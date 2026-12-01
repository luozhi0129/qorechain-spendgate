# H10–16 对抗审查证据包（2026-12-01 11:00 +08 检查点）

审查对象版本：git `9a1ecc2`（Implement channel A via original SDK-direct route and collect H6 evidence）。
审查者：H6 接力检查点运行（非通道 A 代码作者）。交叉审查状态：本地对抗审查 done；
Gemini 网页与 AWS Quick Smart 两路在定时运行中不可用（本地浏览器禁止在定时运行启动），
状态 blocked，排队实时轮次在提交前补齐；本包结论在外路补齐前按「本地单路」标注，不得冒充三路。

## H6 四证据独立复核（本检查点实测，非自述）

- 本地测试：`npm test` 6/6 通过（mock 内层结果，仅证明分类逻辑，不计入链上证据）。
- 链上回读（`GET https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<hash>`，2026-12-01 11:0x +08）：
  付款成功 tx `4CE1A56A…10D6` code 0 / 高度 11058857；单笔超限 tx `AA7C441A…3A93` code 0 / 11058860；
  日限额 tx `1FC61CCE…41A2` code 0 / 11058868；撤销后拒绝 tx `58ED1B3F…73E` code 10 / 11058874，
  raw_log 原文 `linked key is unbound or revoked`；撤销 tx `2AD734C4…D9A` code 0 / 11058871。
  外层 code/高度与 `demo-evidence.json` 逐项一致。
- 内层结果复核：`node src/live.mjs verify` 输出 `allMatch: true`，六笔内层 success 与拒绝原文
  与记录逐字一致（本检查点亲眼核对输出，非转述 PROGRESS.md）。
- 结论：H6 四证据齐全且绑定当前版本 tx 哈希，不触发砍复杂度。

## 对抗审查四角度

### 1. 误判成功（把拒绝读成付款）— PASS
- `src/results.mjs` classifyPayment 失败关闭：内层缺失/非布尔/畸形一律 REFUSED；PAID 仅当
  `inner.success === true`。测试覆盖缺失内层与畸形输入。
- `src/live.mjs` pay()：外层 code 0 时必须 `decodeAuthenticatorExecutions` 且恰好一条内层结果，
  否则抛错；外层非 0 直接 REFUSED。外层 code 从不单独作为付款依据。
- 证据：两笔被拒付款外层 code 均为 0，内层 success=false 且拒绝原文完整，payeeDelta=0。

### 2. 重放 — PASS
- pay() 每笔调用前从链上新取 authenticator nonce（safeFetchAuthNonce），签名绑定该 nonce；
  证据中 nonce 0→5 严格递增，链上强制单调，旧签名无法重放。
- 未链接/已撤销时 nonce 查询 404 返回 0 并继续尝试，链上以 code 10 拒绝（post-revoke-probe 实证），
  不构成绕过。

### 3. 白名单绕过 — 已知限制（P2，非新发现）
- SpendingRule 不表达收款人白名单（PROGRESS 已知限制清单第 3 项）：agent 钥匙在限额内理论上可付
  任意地址，当前仅靠 agent 代码写死 payee（`actors.payee.cosmos`）约束。agent 主机被攻破时
  链上无第二道防线。
- 处置：白名单须放金库合约层（设计 §1.1）。H16 金库未上线即按定版降级：提交材料只宣称
  「链上限额 + 撤销」，不宣称收款人白名单。README 当前未宣称白名单，无需改口。

### 4. README 过度宣称 — PASS（附 P3 一项）
- README 明示 ApprovalVault 与打包未完成、测试网专用、密钥在仓库外 0600 文件，与现状一致；
  「over-limit bills are refused by the chain」有 H6 证据支撑。
- P3：`bills.json` 未被 runEvidence 实际读取（账单在 live.mjs 内硬编码镜像），存在展示集与
  执行集漂移风险。处置：H20 冻结前改为读取 bills.json 或删除该文件，负责人为实时轮次。

## 其余发现

- P2：verify 的 match 只比对内层 success 布尔，不比对拒绝原文与 payeeDelta；原文漂移不会让
  verify 失败。本次人工逐字比对已确认一致。处置：H20 前把 reason 纳入比对（小改动，改后重跑
  verify + 测试）。
- P3：payeeDeltaUqor 为运行时记录，事后无法用历史余额独立复算；内层结果与 tx 事件为一级证据，
  delta 仅作辅助。接受并在此标注。
- 密钥扫描：提交前对仓库跟踪文件做助记词/私钥模式扫描，结果见 PROGRESS.md 本次更新。

## 停止条件核对（定版）
P0/P1：无。P2 两项（白名单已知限制、verify 比对范围）均有处置与期限，不阻断推进；
P3 两项记录在案。下一步：金库通道 H16 决策（上线或降级宣称）→ H20 冻结清单
（全新克隆 verify、按 README 复现、密钥扫描、视频脚本对证据）→ 提交前实时轮次补齐
Gemini + Smart 两路审查并请用户过目提交包。
