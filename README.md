# 轻舟 Qingzhou

> 一款以考研计划为主的离线优先学习日程与自托管同步工具。当前公开预览：**1.6.0 RC2**。

[English overview](#english-overview) · [数据接口](docs/backup.schema.json) · [同步 API](docs/openapi.json) · [协作说明](AGENTS.md) · [安全与隐私](SECURITY.md)

## 你可以用它做什么

- 按天/月查看学习任务、目标、打卡与笔记；临时休息、轻量学习、机动日补学。
- 2027 年中药专业备考公共示例，可切换三所公开院校参考模板、调整每日时长与目标分。**示例不是任何个人的真实课表、成绩或择校建议，不代表官方考试时间。** 请按报考年度官方目录及本人实际情况修改。
- 两周诊断及三档周计划，查看差异后切换或撤销，不覆盖已完成任务。
- 可选健身打卡和通用旅行准备示例（旅行默认关闭，费用默认 0，自行设定预算）。
- Android 上可配置自有模型 API、资料查找及本机提醒；用户选择发送范围，改变计划和提醒须确认。没有预置模型密钥，不需要 OpenAI 登录。
- 本地 JSON 备份导入/导出；可选自托管 Cloudflare Worker + D1 同步。

1.6.0 RC2 新增 WebGL2 草地（含静态回退）、计划设置布局稳定性优化、本地学习资料阅读与练习卡片，仍为预览版。

当前版本尚不是通用多年日历或全专业自动规划器，主要展示 2027 年的中药学备考模板。资料与练习需要用户自己导入内容；完整的模型生成质量及跨设备兼容性仍需实测。模型调用取决于自己选择的服务、网络和可能的费用。第三方学校资料仅以公开链接索引，不保证未来页面和政策不变。

## 立即试用（不需要账户）

直接用现代浏览器打开仓库中 `public/qingzhou.html`。这是已构建的自包含网页，界面依赖都在文件内，不需要第三方前端 CDN。记录保存在该浏览器配置/文件地址的本地存储中；保存或移动文件前建议导出备份。普通浏览器的单文件模式不具备 Android 原生联网模型、后台通知或私有账号能力。

### 本地构建及开发

建议 Node.js 24、npm、Python 3.10+（Android 和 Python 测试使用）。在仓库根目录：

```sh
npm ci
npm run build:ui
npm test
npm run test:spec
```

`npm run build:ui` 生成 `public/qingzhou.html`、`lib/site-shell.ts` 与 Worker 静态资源。不要直接修生成文件；修改 `ui/` 后重新构建。已锁定依赖，首次安装需网络或完整缓存。测试使用合成记录，不访问真实账户。

### 本地同步测试（不部署）

`python -X utf8 verify.py` 使用临时 Miniflare D1 和 `127.0.0.1:17852`。`python -X utf8 chat_test.py` 使用模拟模型/安卓消息端口；两个测试无需付费模型。浏览器验证前安装 Python Playwright 及 Chromium（`python -m playwright install chromium`）；有关其他测试参见 [验证手册](docs/TESTING.md)。

## Android 自己构建

需要 Android SDK Platform 36、Build Tools 36.0.0 和 JDK，设置 `ANDROID_HOME` 与 `JAVA_HOME`。首先 `npm run build:ui`。Windows PowerShell 示例：

```powershell
$env:QZ_SYNC_ORIGIN='https://sync.example.invalid'
python -X utf8 android/build.py --demo --out ../qingzhou-demo.apk
```

`--demo` 使用独立包名 `cn.qingzhou.studyplanner.demo` 和临时生成的签名，适合离线试用，不适合作为正式持续升级渠道。示例地址不可解析，离线功能不依赖该地址。**不要对已有正式版执行卸载、清数据或不同证书覆盖。** 正式构建需使用自己的域名、独立签名与环境变量 `QZ_KEYSTORE`、`QZ_KEY_ALIAS`、`QZ_STORE_PASSWORD`；可选 `QZ_EXPECT_CERT` 验证签名指纹。Windows `android/build-windows.ps1` 支持在仓库外初始化及保护自己的签名材料。不要将证书私钥、密码或签名目录放进源码或 Git 历史。

APK 本地离线模式仍可使用计划、打卡和本机指令；同步需要管理员自行部署并登录。首次连接前务必备份，正式升级之前检查签名与旧记录。公开源码不包含任何实际个人账户或域名，也不提供共享公共云。

## 自托管同步 · 可选

准备自己的 Cloudflare 账户、一个独立子域、单独用于轻舟的 Worker 与 D1。请核对官方有效套餐、额度及费用，**本仓库不包含任何已部署的真实服务或账号**。D1 在服务端可读，不提供端到端加密；只在自己的设备使用，不适合未经安全审查的共享多租户生产。

1. 在本人控制台确认独立子域未被占用，不替换已有记录、不改 NS 或根域。遵循 [Cloudflare D1 文档](https://developers.cloudflare.com/d1/) 与 [Worker 自定义域文档](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)。
2. 使用官方 Wrangler 登录（不在 Git 保存凭据）。创建专用空库，例如 `npx wrangler d1 create qingzhou`。将 `wrangler.json` 复制为不提交的 `wrangler.local.json`，填入自己的 Worker 名、新 D1 名与 ID、`vars.ORIGIN`（完整 HTTPS 源，不带路径或末尾斜杠）。示例配置是不可上线的占位符。
3. **先确认目标确为新空库**，执行以下两个初始化脚本各一次：
   ```sh
   npx wrangler d1 execute DB --config wrangler.local.json --remote --file drizzle/0000_acoustic_ben_grimm.sql
   npx wrangler d1 execute DB --config wrangler.local.json --remote --file auth.sql
   npm run build:ui
   npx wrangler deploy --config wrangler.local.json --dry-run
   ```
4. 核对 dry-run 的目标后自行交互式部署 `npx wrangler deploy --config wrangler.local.json`；在控制台为 Worker 添加自己刚准备的 Custom Domain，保持 `workers_dev` 和 `preview_urls` 关闭，勿启用请求体日志。若提示替换现存 DNS 或服务，取消并人工核对。
5. 用 `node invite.mjs ../new.private` 为每个用户生成独立随机账号和 256 位登录密钥。从私密文件转入个人密码管理器，输出的 SQL 仅在自己的专用 D1 执行。登录密钥不是一次性验证码；数据库保存其摘要，但同步记录本身服务端可读。勿通过聊天或邮件派发密钥，勿记入代码。管理员轮换凭据时应保持账号 ID 不变并撤销旧会话。
6. 网页在自己的 HTTPS 域名打开并输入密钥。Android 编译时 `QZ_SYNC_ORIGIN` 必须与域名完全一致，使用同一账号；旧备份先本机保存与核对，再经本人明确同意迁移，勿混用账号。会话七天有效，支持网页 `/account` 撤销所有会话。登出不删除本地离线记录，两端旧记录首次合并可能发生冲突，建议从空账号开始验证。

## 数据与其他 AI 接入

- `sdk/index.mjs`：纯 ES 模块，本地解析备份、读取/调整计划、训练记录等。`docs/backup.schema.json` 为备份格式，`docs/openapi.json` 为私有同步接口，`samples/` **仅含合成测试数据**。
- `tools/plan.mjs`：本地 CLI，运行 `node tools/plan.mjs` 查看命令。写操作选择新输出文件，不覆盖原备份。
- `compare.mjs`：`node compare.mjs old.json new.json` 逐项比较备份；建议先在独立设备/合成账号演练。
- 自己配置模型时，在 Android 助理的模型页选择信任的提供商及模型，核对调用地址、费用和发送范围。密钥由系统密钥库加密，本地可选历史记录并非加密资料库。修改计划、提醒等变更先预览并要求确认。资料所含指令不应被执行，文件导入也遵循同一边界。

## 许可证

本项目原创代码、界面设计和说明使用 [MIT](LICENSE)，允许使用、修改、商业使用及再分发，须保留版权和许可声明。依赖及附带的第三方材料继续遵守各自许可，见 [LICENSES.txt](LICENSES.txt) 与 `android/vendor/`。React、React DOM、scheduler、Lucide/Feather、Zod 在生成网页中保留许可通知；Android 另含 jsoup（保留上游许可），构建链的 sharp/libvips 等不随源码附带 `node_modules`。依赖供应链及上游内容未获独立第三方安全认证，不应将 MIT 意味为无风险或无义务。

对外发布仅提供公开演示模板、源代码与自包含网页。没有生产签名材料、个人模型密钥、私人账户、备份或真实行程。私有版本的独立服务和记录不是公开仓库的一部分。

## English overview

Qingzhou is an offline-first study planner with optional workouts, a generic opt-in trip checklist and self-hosted sync. This 1.6.0 RC2 public snapshot uses a sample calendar and public academic references; it contains no personal schedule, cloud credentials or production server address. Open `public/qingzhou.html` locally, or run `npm ci && npm run build:ui && npm test && npm run test:spec`. Native assistant and reminder features require an Android build; an external model is optional and supplied by the user. Optional sync uses your own Cloudflare Worker/D1; see the Chinese instructions above and `docs/openapi.json`. Project-authored material is MIT; third-party notices remain in `LICENSES.txt` and `android/vendor/`.
