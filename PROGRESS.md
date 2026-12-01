# QoreChain Advanced A — 进度（冲刺启动轮，2026-12-01 02:00 +08 起）

截止：2026-12-03 07:59（Asia/Singapore / 北京时间，UTC+8），官网 Rules 复核 2026-12-01 02:02 +08：
提交截止 2026-12-02 23:59 UTC，与设计一致；每项目需公开 GitHub 仓库、README、封面图、≤3 分钟视频、测试网地址；
MIT/Apache-2.0；可用官方 kits/templates 但须在 README 注明出处，抄袭取消资格。

## H0 检查表（2026-12-01 02:00–02:05 +08 实测）

| 项 | 结果 | 证据 |
|---|---|---|
| abstractaccount 模块开关 | PASS：`enabled: true`（max_session_keys 10, max_spending_rules 5, default_session_ttl 86400） | `GET https://api-testnet.qore.host/qorechain/abstractaccount/v1/config` HTTP 200，2026-12-01 02:01 +08 |
| Owner 余额 | PASS：98.823763 QOR（98823763 uqor） | `GET /cosmos/bank/v1beta1/balances/qor1ee0qtcm648zqxj56klpshpmhjkxquxjg757sh6` HTTP 200，同上 |
| 官方规则 | PASS：截止与提交物与设计一致（见上） | https://build.qorechain.io/rules 全文读回 2026-12-01 02:02 +08 |
| advanced-a 目录现状 | 空：仅 design-2026-11-26.md，无既有实现 | 目录清单 2026-12-01 02:00 +08 |
| Gas 钱包 | 已建：relayer `qor1f97wzhktuv9evlqzrfvqp52camypgy3cprz3a2`，由 Owner 转入测试币注资（未走水龙头浏览器步骤），PQC 钥匙已注册 | 注资 tx `9E443E4757B41C0D7968CBAFC1C5FB33D5410A251BA4B4A6E53949017EE8C245`；PQC 注册 tx `54E9605879EAA4C3A62FBABBD4E3833AC9EF786B241186037DFF31682675DF61` |
| 通道 A 实现 | 已完成（原创 SDK 直连，见下） | link tx `4246FACCC87EA474F2583C3192E28C3A00FE57263DBAF942059B1A9EAB2295F5` |

## 路线决定与通道 A 实证（2026-12-01 08:51 +08 用户选「原创」）

用户已选原创 SDK 直连路线：不运行、不复制触发执行风险检查的上游克隆内容，`upstream/` 继续隔离未动。
实现为原创代码 `src/live.mjs`，只使用已发布的 `@qorechain/sdk` 0.14.0 authenticator 助手与 Quantum Pass 已验证的混合签名路径：
Owner 混合签名 link（`linkAuthenticatorMsgs`，规则 perTx 1 QOR / daily 3 QOR / uqor，权限仅 `send`）；
agent 为本地 ed25519 钥匙，付款经 `buildPhantomExecuteCosmos` 签名、由独立 relayer 混合签名广播；
每笔结果用 `decodeAuthenticatorExecutions` 读内层成败。密钥只存仓库外 0600 文件，Owner 助记词派生地址与注册地址不一致时脚本拒绝签名。

本地测试 6/6 通过（mock 内层结果，非链上证据）。链上证据见下表与 `demo-evidence.json`；
`node src/live.mjs verify` 已逐笔回读链上 tx，内层结果与记录全部一致（allMatch: true）。

## H6 四证据表（已采集，2026-12-01 08:56 +08，证据绑定 tx 哈希）

| # | 证据 | 状态 | tx 哈希 | 备注 |
|---|---|---|---|---|
| 1 | 付款成功（内层 success=true 且余额变化一致） | PASS | `4CE1A56A22D64363766E55BEEE86AA95CEFAD2DFAA8699E47C90DD1C32C710D6`（高度 11058857） | 0.8 QOR，payee 余额 +800000 uqor；另有 0.5 与 1.0 QOR 两笔成功（见 demo-evidence.json） |
| 2 | 单笔超限拒绝（内层失败 + 拒绝原文） | PASS | `AA7C441A9F5A4622F7E124792E1408FB7436C6B2DD5FB910DF1F1954F7C73A93`（高度 11058860） | 外层 code 0，内层 success=false：`per-tx limit 1000000uqor exceeded (attempted 5000000)` |
| 3 | 日限额拒绝（内层失败 + 拒绝原文） | PASS | `1FC61CCE3D8B72187C7269AA98AA8E5AE05A6F5B79475AD249CAA7BCE4B641A2`（高度 11058868） | 外层 code 0，内层 success=false：`daily limit 3000000uqor exceeded: spent 2300000, remaining 700000, attempted 900000` |
| 4 | 撤销后拒绝（unbound or revoked） | PASS | 撤销 tx `2AD734C44DFDD63C733A6C282E017D8180E08963670CE74206C229D613DADD9A`；拒绝 tx `58ED1B3FE33C76B2285E18D30E2C518DB9E592235883F6511ADB0F54EC21773E`（高度 11058874） | tx code 10：`linked key is unbound or revoked`；链上回读 agent revoked=true |

H6 规则（定版）：四证据齐全，通道 A 端到端切片成立，不触发砍复杂度；后续按 H10–16 对抗审查与打包推进，H20 冻结、H24 后只修 P0。

## 已知限制清单（不得临场删改）

- AI Agents 类别奖金美元数官网未公布（未核实）。
- 中国/新加坡居民奖金发放资格未核实（排除名单未公布）。
- SpendingRule 不表达收款人白名单，须放合约层（设计 §1.1）。
- 被拒付款外层 code 仍为 0，必须解码内层结果（设计 §1.1）。
- 本地单元测试（mock）不是链上证据，不计入 H6 四证据。

## 排队到实时轮次（Windows C）的浏览器步骤

1. 官网规则提交前复看（H0 已做文本复核，提交前再复看一次）。
2. ~~Gas 钱包水龙头~~ 已改走 Owner 转账小额测试币完成注资（见 H0 表），无需浏览器。
3. 提交表单、视频上传（提交前须交叉审查 + 用户过目提交包）。

## 里程碑提交

- 本地提交：`spendgate/` 初始骨架（原创代码 + 本进度文件）；2026-12-01 原创 SDK 直连通道 A 实现与 H6 证据（`src/live.mjs`、`demo-evidence.json`）。未 push：尚无公开仓库，
  公开仓库创建与推送属公开状态变更，排队到实时轮次并经用户过目后进行。

## H6 接力检查点（2026-12-01 11:00 +08，定时运行）

- 启动轮次已结束（无活跃子代理、git 工作区干净、末次提交 `9a1ecc2`），本检查点独立复核 H6：
  本地测试 6/6 通过；五笔 tx 经测试网 API 回读，外层 code/高度与 `demo-evidence.json` 一致；
  `node src/live.mjs verify` 输出 `allMatch: true`，内层结果与拒绝原文逐字一致。四证据齐全，
  不触发砍复杂度。
- H10–16 对抗审查证据包已备：`ADVERSARIAL-REVIEW.md`。误判成功与重放两角度 PASS；
  白名单缺口为已知限制（P2，H16 金库决策）；verify 比对范围（P2）与 bills.json 漂移（P3）
  已记录处置与期限。无 P0/P1。交叉审查为本地单路，Gemini + Smart 两路排队实时轮次补齐。
- 密钥扫描：跟踪文件仅有助记词处理代码引用，无密钥值；`approval-queue.json` 已在 .gitignore。
- 下一步：H16 金库上线/降级决策 → H20 冻结清单 → 提交前实时轮次补齐两路审查、公开仓库
  创建与推送、用户过目提交包。截止 2026-12-03 07:59 +08（提交 2026-12-02 23:59 UTC）。

## H16 降级决策与预冻结修复（2026-12-01 18:45 +08 本地打包准备）

- **H16 决策（已记录）**：ApprovalVault 金库未上线（仓库内无合约实现），按设计 §6 风险 3
  降级：提交材料只声称链上限额（perTx/daily/denom/过期）、send-only 权限与撤销，
  **明确不声称收款人白名单**；被拒账单进入 Owner 审批队列（链下人工复核清单），
  本条目不包含金库签名放款。核心叙事（链限额 + 撤销）不受影响，H6 四证据即其支撑。
- **预冻结修复（对抗审查 P2/P3）**：
  - P2 verify 比对范围：`src/results.mjs` 新增 `evidenceMatches`，verify 现比对内层
    success 与拒绝原文（逐字）；理由漂移即 match=false。新增单测覆盖漂移情形。
  - P3 bills.json 漂移：`runEvidence` 改为读取 `bills.json`（单一事实源，含条目校验），
    删除硬编码镜像。`bills.json` 五笔与 `demo-evidence.json` 金额一致（0.8/5.0/0.5/1.0/0.9）。
  - P3 payeeDelta 为运行时记录：维持原标注（辅助证据，一级证据为内层结果与 tx）。
- **复测结果**：`npm test` 7/7 通过；`node src/live.mjs verify`（只读）在新比对下
  `allMatch: true`，六笔内层 success 与拒绝原文逐字一致；跟踪文件密钥扫描无密钥值
  （仅助记词处理代码引用）。全新克隆核查（本地提交后，/tmp 克隆）：`npm test` 通过、
  `npm install --ignore-scripts` 后 `node src/live.mjs verify` 输出 `allMatch: true`，
  克隆工作区干净。
- **提交材料草案（本地）**：README 定稿（降级口径、证据表、复现步骤）、`AI_USAGE.md`、
  `LICENSE`（MIT）、`SUBMISSION-CHECKLIST.md`、`VIDEO-SCRIPT.md`（≤3 分钟分镜）、
  `cover.svg`（封面草案）。材料无白名单声称、无官网未公布奖金美元数。
- **交叉审查状态**：本地单路（对抗审查 + 本次预冻结复测）；Gemini 网页与 AWS Quick
  Smart 两路未做，排队提交前实时轮次补齐。公开仓库创建/推送、视频录制上传、表单提交
  均未做，待实时轮次经用户过目后进行。
