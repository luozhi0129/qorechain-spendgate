// SpendGate live testnet runner (original code for this project).
//
// Route: original SDK-direct implementation. This file does not copy or run
// the QoreChain workshop repository. It uses the published @qorechain/sdk
// authenticator helpers and the same hybrid signer proven by Quantum Pass.
//
// Safety invariants:
// - testnet only (qorechain-diana); no mainnet endpoints are accepted;
// - Owner mnemonic is read from a local 0600 file and checked against the
//   expected registered testnet address before any signing;
// - relayer/agent secrets live in ~/.config/qorechain-spendgate/secrets.json
//   (0600), outside this repository;
// - the agent performs no limit checks: every bill is attempted and the
//   chain decides. Outcomes come from decodeAuthenticatorExecutions, never
//   from the outer tx code alone.
import { createPrivateKey, createPublicKey, randomBytes, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { StargateClient } from "@cosmjs/stargate";
import {
  EthNativeSigner,
  buildPhantomExecuteCosmos,
  buildRegisterPqcKeyMsg,
  decodeAuthenticatorExecutions,
  deriveUnifiedAccount,
  fetchAuthNonce,
  fetchAuthenticators,
  fetchPqcStatus,
  fetchSpendingRules,
  generateMnemonic,
  isRegisteredPqcKey,
  linkAuthenticatorMsgs,
  revokeAuthenticatorMsg,
  signAuthenticatorLinkEd25519,
  signProofOfPossession,
} from "@qorechain/sdk";
import { evidenceMatches, partitionAttempts } from "./results.mjs";
import { saveQueue } from "./queue.mjs";

const CHAIN_ID = "qorechain-diana";
const REST = "https://api-testnet.qore.host";
const RPC = "https://rpc-testnet.qore.host";
const EXPECTED_OWNER = "qor1ee0qtcm648zqxj56klpshpmhjkxquxjg757sh6";
const FEE = { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" };
const PER_TX_UQOR = 1_000_000n;
const DAILY_UQOR = 3_000_000n;
const RELAYER_TARGET_UQOR = 2_000_000n;

const here = dirname(fileURLToPath(import.meta.url));
const repoDir = dirname(here);
const secretsPath = join(homedir(), ".config", "qorechain-spendgate", "secrets.json");
const evidencePath = join(repoDir, "demo-evidence.json");
const billsPath = join(repoDir, "bills.json");
const queuePath = join(repoDir, "approval-queue.json");

function readOwnerMnemonic() {
  const path = process.env.OWNER_MNEMONIC_FILE
    ?? join(homedir(), "workspace", "makefun", "qorechain", "testnet-wallet-recovery.txt");
  const lines = readFileSync(path, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const candidates = lines.filter((l) => l.split(/\s+/).length === 24);
  if (candidates.length !== 1) throw new Error(`expected exactly one 24-word mnemonic line in ${path}`);
  return candidates[0];
}

function loadSecrets(create = false) {
  if (!existsSync(secretsPath)) {
    if (!create) throw new Error(`secrets not initialized; run: node src/live.mjs init`);
    mkdirSync(dirname(secretsPath), { recursive: true, mode: 0o700 });
    const secrets = {
      relayerMnemonic: generateMnemonic(256),
      agentSeedHex: randomBytes(32).toString("hex"),
      createdAt: new Date().toISOString(),
    };
    writeFileSync(secretsPath, JSON.stringify(secrets, null, 2) + "\n", { mode: 0o600 });
    return secrets;
  }
  const parsed = JSON.parse(readFileSync(secretsPath, "utf8"));
  if (!parsed.relayerMnemonic || !/^[0-9a-f]{64}$/i.test(parsed.agentSeedHex ?? "")) {
    throw new Error(`secrets file is malformed: ${secretsPath}`);
  }
  return parsed;
}

function ed25519Keypair(seedHex) {
  const seed = Buffer.from(seedHex, "hex");
  if (seed.length !== 32) throw new Error("agent seed must be 32 bytes");
  const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]);
  const privateKey = createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  const jwk = createPublicKey(privateKey).export({ format: "jwk" });
  const publicKey = Buffer.from(jwk.x, "base64url");
  if (publicKey.length !== 32) throw new Error("derived ed25519 public key is not 32 bytes");
  return {
    publicKey,
    wallet: {
      publicKey,
      async signMessage(message) {
        return { signature: sign(null, Buffer.from(message), privateKey) };
      },
    },
  };
}

async function loadActors(createSecrets = false) {
  const owner = await deriveUnifiedAccount(readOwnerMnemonic(), 0);
  if (owner.cosmos !== EXPECTED_OWNER) {
    throw new Error(`Owner mnemonic derives ${owner.cosmos}, expected ${EXPECTED_OWNER}; refusing to sign`);
  }
  const secrets = loadSecrets(createSecrets);
  const relayer = await deriveUnifiedAccount(secrets.relayerMnemonic, 0);
  const payee = await deriveUnifiedAccount(secrets.relayerMnemonic, 1);
  const agent = ed25519Keypair(secrets.agentSeedHex);
  return { owner, relayer, payee, agent, secrets };
}

async function getJson(path) {
  const res = await fetch(`${REST}${path}`);
  if (!res.ok) throw new Error(`GET ${path} failed: HTTP ${res.status}`);
  return res.json();
}

async function safeFetchAuthenticators(address) {
  try {
    return await fetchAuthenticators({ rest: REST, address });
  } catch (err) {
    if (String(err?.message ?? err).includes("HTTP 404")) return [];
    throw err;
  }
}

async function safeFetchSpendingRules(address) {
  try {
    return await fetchSpendingRules({ rest: REST, address });
  } catch (err) {
    if (String(err?.message ?? err).includes("HTTP 404")) return { rules: [], authenticatorRules: [] };
    throw err;
  }
}

async function safeFetchAuthNonce(address, pubkey) {
  try {
    return await fetchAuthNonce({ rest: REST, address, pubkey });
  } catch (err) {
    if (String(err?.message ?? err).includes("HTTP 404")) return { nonce: 0n, linked: false };
    throw err;
  }
}

async function balanceUqor(address) {
  const body = await getJson(`/cosmos/bank/v1beta1/balances/${address}`);
  const coin = (body.balances ?? []).find((b) => b.denom === "uqor");
  return BigInt(coin?.amount ?? "0");
}

async function accountSequence(address) {
  const res = await fetch(`${REST}/cosmos/auth/v1beta1/accounts/${address}`);
  if (res.status === 404) throw new Error(`${address} does not exist on chain yet: fund it first`);
  if (!res.ok) throw new Error(`account query failed: HTTP ${res.status}`);
  const body = await res.json();
  const acc = body.account?.base_account ?? body.account ?? {};
  return { accountNumber: BigInt(acc.account_number ?? "0"), sequence: BigInt(acc.sequence ?? "0") };
}

async function broadcast(account, mode, messages) {
  const { accountNumber, sequence } = await accountSequence(account.cosmos);
  const signer = new EthNativeSigner(account, { signMode: mode, rest: REST });
  const transport = await StargateClient.connect(RPC);
  try {
    try {
      const res = await signer.signAndBroadcast(transport, {
        chainId: CHAIN_ID,
        accountNumber,
        sequence,
        fee: FEE,
        messages,
      });
      return { txHash: res.transactionHash, code: res.code, rawLog: res.rawLog ?? "" };
    } catch (err) {
      if (err && typeof err === "object" && "transactionHash" in err) {
        return { txHash: err.transactionHash, code: err.code ?? -1, rawLog: err.rawLog ?? err.message ?? "" };
      }
      throw err;
    }
  } finally {
    transport.disconnect();
  }
}

async function fetchTx(txHash) {
  const transport = await StargateClient.connect(RPC);
  try {
    for (let i = 0; i < 10; i++) {
      const tx = await transport.getTx(txHash);
      if (tx) return tx;
      await new Promise((r) => setTimeout(r, 1500));
    }
    throw new Error(`tx ${txHash} not found after polling`);
  } finally {
    transport.disconnect();
  }
}

function publicActors(actors) {
  return {
    owner: actors.owner.cosmos,
    relayer: actors.relayer.cosmos,
    payee: actors.payee.cosmos,
    agentPubkeyHex: actors.agent.publicKey.toString("hex"),
  };
}

async function status(actors) {
  const config = await getJson("/qorechain/abstractaccount/v1/config");
  const [ownerBal, relayerBal, payeeBal, authenticators, rules, authNonce] = await Promise.all([
    balanceUqor(actors.owner.cosmos),
    balanceUqor(actors.relayer.cosmos),
    balanceUqor(actors.payee.cosmos),
    safeFetchAuthenticators(actors.owner.cosmos),
    safeFetchSpendingRules(actors.owner.cosmos),
    safeFetchAuthNonce(actors.owner.cosmos, actors.agent.publicKey),
  ]);
  const agentHex = actors.agent.publicKey.toString("hex");
  return {
    chainId: CHAIN_ID,
    configEnabled: config.config?.enabled ?? config.enabled ?? null,
    ...publicActors(actors),
    balancesUqor: {
      owner: ownerBal.toString(),
      relayer: relayerBal.toString(),
      payee: payeeBal.toString(),
    },
    agent: (() => {
      const found = authenticators.find((a) => a.pubkeyHex.toLowerCase() === agentHex);
      if (!found) return null;
      return {
        scheme: found.scheme,
        pubkeyHex: found.pubkeyHex,
        permissions: found.permissions,
        expiryUnix: found.expiryUnix.toString(),
        label: found.label,
        createdAtUnix: found.createdAtUnix.toString(),
        revoked: found.revoked,
        hasSpendRule: found.hasSpendRule,
      };
    })(),
    rules: rules.rules.map((r) => ({
      id: r.id,
      perTxLimit: r.perTxLimit.toString(),
      dailyLimit: r.dailyLimit.toString(),
      allowedDenoms: r.allowedDenoms,
      enabled: r.enabled,
    })),
    authNonce: { nonce: authNonce.nonce.toString(), linked: authNonce.linked },
  };
}

async function ensureRelayerReady(actors) {
  const steps = [];
  let relayerBal = await balanceUqor(actors.relayer.cosmos);
  if (relayerBal < RELAYER_TARGET_UQOR) {
    const topUp = RELAYER_TARGET_UQOR - relayerBal;
    const { accountNumber, sequence } = await accountSequence(actors.owner.cosmos);
    const signer = new EthNativeSigner(actors.owner, { signMode: "hybrid", rest: REST });
    const transport = await StargateClient.connect(RPC);
    try {
      const res = await signer.bankSend(
        transport,
        actors.relayer.cosmos,
        [{ denom: "uqor", amount: topUp.toString() }],
        { chainId: CHAIN_ID, accountNumber, sequence, fee: FEE },
      );
      steps.push({ step: "fund-relayer", txHash: res.transactionHash, amountUqor: topUp.toString() });
    } finally {
      transport.disconnect();
    }
    relayerBal = await balanceUqor(actors.relayer.cosmos);
  }
  const pqc = await fetchPqcStatus({ rest: REST, address: actors.relayer.cosmos });
  const mine = pqc.registered ? isRegisteredPqcKey(pqc, actors.relayer.pqc.publicKey) : false;
  if (pqc.registered && mine === false) throw new Error("relayer has a different registered PQC key; refusing to continue");
  if (!pqc.registered) {
    const proof = signProofOfPossession({ chainId: CHAIN_ID, account: actors.relayer.cosmos, keypair: actors.relayer.pqc });
    const msg = buildRegisterPqcKeyMsg(actors.relayer.cosmos, { pqcKeypair: actors.relayer.pqc, proofOfPossession: proof });
    const res = await broadcast(actors.relayer, "classical", [msg]);
    if (res.code !== 0) throw new Error(`relayer PQC registration failed: ${res.rawLog}`);
    steps.push({ step: "register-relayer-pqc", txHash: res.txHash });
  }
  return { steps, relayerBalanceUqor: relayerBal.toString() };
}

async function ensureLinked(actors) {
  const agentHex = actors.agent.publicKey.toString("hex");
  const authenticators = await safeFetchAuthenticators(actors.owner.cosmos);
  const existing = authenticators.find((a) => a.pubkeyHex.toLowerCase() === agentHex);
  if (existing && !existing.revoked) {
    const rules = await safeFetchSpendingRules(actors.owner.cosmos);
    const first = rules.rules.find((r) => r.enabled);
    if (!first || first.perTxLimit !== PER_TX_UQOR || first.dailyLimit !== DAILY_UQOR || !first.allowedDenoms.includes("uqor")) {
      throw new Error("agent is linked but the first enabled spending rule does not match SpendGate limits");
    }
    return { step: "link-agent", alreadyLinked: true };
  }
  if (existing?.revoked) throw new Error("agent key is already revoked; evidence run cannot reuse it");
  const proof = signAuthenticatorLinkEd25519({
    chainId: CHAIN_ID,
    account: actors.owner.cosmos,
    privateKey: Buffer.from(actors.secrets.agentSeedHex, "hex"),
  });
  const msgs = linkAuthenticatorMsgs({
    owner: actors.owner.cosmos,
    chainId: CHAIN_ID,
    scheme: proof.scheme,
    pubkey: proof.pubkey,
    possessionProof: proof.possessionProof,
    permissions: ["send"],
    expiryUnix: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
    label: "spendgate-agent",
    spendingRules: [{
      id: "spendgate",
      enabled: true,
      perTxLimit: PER_TX_UQOR.toString(),
      dailyLimit: DAILY_UQOR.toString(),
      allowedDenoms: ["uqor"],
    }],
  });
  const res = await broadcast(actors.owner, "hybrid", msgs);
  if (res.code !== 0) throw new Error(`link failed: ${res.rawLog}`);
  return { step: "link-agent", txHash: res.txHash };
}

async function pay(actors, bill) {
  const authNonce = await safeFetchAuthNonce(actors.owner.cosmos, actors.agent.publicKey);
  const msg = await buildPhantomExecuteCosmos({
    wallet: actors.agent.wallet,
    relayer: actors.relayer.cosmos,
    chainId: CHAIN_ID,
    account: actors.owner.cosmos,
    to: actors.payee.cosmos,
    amount: `${bill.amountUqor}uqor`,
    nonce: authNonce.nonce,
  });
  const payeeBefore = await balanceUqor(actors.payee.cosmos);
  const res = await broadcast(actors.relayer, "hybrid", [msg]);
  const tx = await fetchTx(res.txHash);
  let inner;
  if (tx.code === 0) {
    const decoded = decodeAuthenticatorExecutions(tx, [msg]);
    if (decoded.length !== 1) throw new Error(`expected one authenticator execution in ${res.txHash}, got ${decoded.length}`);
    inner = { success: decoded[0].success, reason: decoded[0].reason || decoded[0].vmError || "" };
  } else {
    inner = { success: false, reason: tx.rawLog || res.rawLog || `tx code ${tx.code}` };
  }
  const payeeAfter = await balanceUqor(actors.payee.cosmos);
  return {
    bill: { id: bill.id, to: actors.payee.cosmos, amountQor: Number(bill.amountUqor) / 1_000_000, memo: bill.memo },
    txHash: res.txHash,
    txCode: tx.code,
    height: tx.height,
    nonce: authNonce.nonce.toString(),
    inner,
    payeeBalanceBeforeUqor: payeeBefore.toString(),
    payeeBalanceAfterUqor: payeeAfter.toString(),
    payeeDeltaUqor: (payeeAfter - payeeBefore).toString(),
  };
}

async function runEvidence(actors) {
  const setup = [];
  setup.push(await ensureRelayerReady(actors));
  setup.push(await ensureLinked(actors));

  // Bills come from bills.json (single source of truth; the display set and
  // the executed set cannot drift — pre-freeze fix for adversarial-review P3).
  const bills = JSON.parse(readFileSync(billsPath, "utf8")).map((b) => {
    if (!b || typeof b.id !== "string" || typeof b.amountQor !== "number" || !(b.amountQor > 0)) {
      throw new Error(`invalid bill entry in bills.json: ${JSON.stringify(b)}`);
    }
    return { id: b.id, amountUqor: String(Math.round(b.amountQor * 1_000_000)), memo: b.memo ?? "" };
  });
  const attempts = [];
  for (const bill of bills) attempts.push(await pay(actors, bill));

  const revokeMsg = revokeAuthenticatorMsg({
    owner: actors.owner.cosmos,
    scheme: "ed25519",
    pubkey: actors.agent.publicKey,
  });
  const revoke = await broadcast(actors.owner, "hybrid", [revokeMsg]);
  if (revoke.code !== 0) throw new Error(`revoke failed: ${revoke.rawLog}`);
  const afterRevoke = await pay(actors, { id: "post-revoke-probe", amountUqor: "100000", memo: "must be refused after revoke" });
  attempts.push(afterRevoke);

  const { paid, queue } = partitionAttempts(attempts);
  saveQueue(queuePath, queue, { generatedAt: new Date().toISOString(), chainId: CHAIN_ID });
  const evidence = {
    generatedAt: new Date().toISOString(),
    chainId: CHAIN_ID,
    route: "original SDK-direct (no workshop repository code)",
    limits: { perTxUqor: PER_TX_UQOR.toString(), dailyUqor: DAILY_UQOR.toString(), allowedDenoms: ["uqor"] },
    actors: publicActors(actors),
    setup,
    revoke: { txHash: revoke.txHash },
    attempts: attempts.map((a) => ({
      billId: a.bill.id,
      amountUqor: String(Math.round(a.bill.amountQor * 1_000_000)),
      txHash: a.txHash,
      txCode: a.txCode,
      height: a.height,
      nonce: a.nonce,
      inner: a.inner,
      payeeDeltaUqor: a.payeeDeltaUqor,
    })),
    paid: paid.map((p) => p.billId),
    queued: queue.map((q) => ({ billId: q.billId, reason: q.reason })),
  };
  writeFileSync(evidencePath, JSON.stringify(evidence, null, 2) + "\n", "utf8");
  return evidence;
}

async function verifyEvidence() {
  const evidence = JSON.parse(readFileSync(evidencePath, "utf8"));
  const checks = [];
  for (const attempt of evidence.attempts) {
    const tx = await fetchTx(attempt.txHash);
    let inner = null;
    if (tx.code === 0) {
      const decoded = decodeAuthenticatorExecutions(tx);
      inner = decoded[0] ? { success: decoded[0].success, reason: decoded[0].reason || decoded[0].vmError || "" } : null;
    } else {
      inner = { success: false, reason: tx.rawLog };
    }
    checks.push({
      billId: attempt.billId,
      txHash: attempt.txHash,
      txCode: tx.code,
      height: tx.height,
      recordedInner: attempt.inner,
      chainInner: inner,
      match: evidenceMatches(attempt.inner, inner),
    });
  }
  return { checks, allMatch: checks.every((c) => c.match) };
}

const cmd = process.argv[2] ?? "status";
try {
  if (cmd === "init") {
    const actors = await loadActors(true);
    console.log(JSON.stringify({ initialized: true, secretsPath, ...publicActors(actors) }, null, 2));
  } else if (cmd === "status") {
    console.log(JSON.stringify(await status(await loadActors(false)), null, 2));
  } else if (cmd === "setup") {
    const actors = await loadActors(false);
    console.log(JSON.stringify({ relayer: await ensureRelayerReady(actors), link: await ensureLinked(actors), status: await status(actors) }, null, 2));
  } else if (cmd === "run") {
    console.log(JSON.stringify(await runEvidence(await loadActors(false)), null, 2));
  } else if (cmd === "verify") {
    console.log(JSON.stringify(await verifyEvidence(), null, 2));
  } else {
    console.error("Usage: node src/live.mjs init|status|setup|run|verify");
    process.exitCode = 1;
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
