<div align="center">
  <img src="public/assets/app-icon-192.png" width="96" height="96" alt="Life Ledger 图标" />
  <h1>Life Ledger · 深度复盘</h1>
  <p><strong>理解过去，塑造未来。</strong></p>
  <p><em>一个帮助你理解过去，而不仅仅规划未来的个人深度复盘系统。</em></p>

  <p>
    <strong><a href="README.md">English</a></strong> ·
    <strong><a href="README.zh-CN.md">简体中文</a></strong> ·
    <strong><a href="README.de-DE.md">Deutsch</a></strong>
  </p>

  <p>
    <a href="https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=zh">
      <img src="https://img.shields.io/badge/立即使用-仅本机保存-1f6f54?style=for-the-badge" alt="立即使用 Life Ledger 仅本机版" />
    </a>
    <a href="https://github.com/zubin-li/life-ledger-deep-review/releases/latest">
      <img src="https://img.shields.io/badge/下载-macOS_Apple芯片-1d1d1f?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="下载 Apple 芯片 macOS 应用" />
    </a>
    <a href="docs/cloudbase-china.zh-CN.md">
      <img src="https://img.shields.io/badge/Deploy_to_CloudBase-006EFF?style=for-the-badge&logo=tencentcloud&logoColor=white" alt="Deploy to CloudBase" />
    </a>
  </p>
</div>

<p align="center">
  <strong>交给编码代理部署或升级：</strong>
  <a href="docs/deploy-with-codex.md">English</a> ·
  <a href="docs/deploy-with-codex.zh-CN.md">简体中文</a> ·
  <a href="docs/deploy-with-codex.de-DE.md">Deutsch</a>
</p>

<p align="center">
  <img src="docs/images/demo-preview/zh-desktop/zh-08-ledger-v21.png" width="100%" alt="Life Ledger 2.1 记账：月览、分类与快速录入" />
</p>

<p align="center">
  <strong>用三分钟说下今天，让日历、习惯、心情与记忆沉淀成一份私人复盘。</strong><br />
  <sub>可以立即在一个浏览器中使用，也可以自己部署，实现私密的跨设备同步。</sub>
</p>

<table>
  <tr>
    <td width="33%"><strong>轻松留下记录</strong><br />勾选习惯、读取日历背景，或把一段短语音整理成可编辑的复盘。</td>
    <td width="33%"><strong>看见完整轨迹</strong><br />从一天走到一周与一个月，在趋势之外保留真实的生活背景。</td>
    <td width="33%"><strong>始终掌握数据</strong><br />只存在本机、自己部署同步，或随时导出完整且可迁移的历史。</td>
  </tr>
</table>

<p align="center">
  <a href="https://zubin-li.github.io/life-ledger-deep-review/?mode=local&amp;lang=zh"><strong>立即体验私密版本</strong></a> ·
  <a href="https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22"><strong>一起共建下一版本</strong></a> ·
  <a href="https://github.com/zubin-li/life-ledger-deep-review/discussions"><strong>参与讨论</strong></a>
</p>

## 为什么是 Life Ledger？

很多效率工具关注的是：

> 下一步应该做什么。

Life Ledger 更关注的是：

> 你已经走过了怎样的路。

它用一种尽可能简单的方式，记录每天的习惯、状态、重点以及每周的思考，让那些原本容易被遗忘的日常，慢慢沉淀成一条属于自己的成长轨迹。

Life Ledger 不希望把生活变成一连串数字。

它希望帮助你更好地理解自己的成长。

随着时间积累，这些数据不再只是打卡记录，而会逐渐成为一份属于自己的成长历史。

Life Ledger 始终坚持一个原则：

> **你的数据属于你，你的人生记录也属于你。**

你可以完全在本地使用，也可以部署到自己的 Cloudflare，或者随时导出全部数据。

没有中心化账号，没有广告，也没有平台锁定。

## Deep Review（深度复盘）

Deep Review 是 Life Ledger 的核心理念。

它不是为了记录更多，而是为了帮助自己持续复盘。

每天留下少量记录。每周认真回顾一次。每个月重新理解自己。最终，把那些零散的日常连接成一条完整的人生成长轨迹。

复盘不是为了提高效率。

而是为了获得更清晰的自我认知。

## AI 辅助复盘

Life Ledger 负责记录，AI 帮助理解。

在自己部署的 Cloudflare 版本中，点击每日复盘里的**快速记录**，就可以把一段口述整理成清晰、可编辑的当日复盘。实时音量反馈会提示麦克风声音是否过轻；转写会把当前习惯、专注主题与目标作为私有词汇背景。Cloudflare Workers AI 会删除口语赘词，只在上下文高度明确时谨慎修正疑似识别错误，并且只基于你真正说过的内容重新组织表达；确认草稿后才会追加到今日日记。

不需要另外填写 AI API Key。录音只在处理期间短暂存在，不会进入 Life Ledger、D1、同步数据或备份；只有你主动确认保存的文字才会成为历史记录。

AI 不负责替你思考。它只是帮助你更好地看见自己。

> **部署说明：** AI 语音复盘仅在自己部署的 Cloudflare 版本开放；纯本机版与 CloudBase 版仍可完整使用普通记录功能。

## 主要功能

- 每日习惯、目标数值和生效日期管理
- 只读每日日历、心情、日记与事件记录；时间轴 **日度** 视图在连续多天有日记或心情原因时显示 **连续记录 streak** 徽章；在有记账与心情数据时还可显示 **近 30 天心情与支出** 软提示并链接复盘 **心情与支出** 散点图；空列表时用 hairline 空态与 **去写今日复盘**（月份筛选无结果时显示横向 search-empty 条）；**日历** 模式空月同样带该按钮，侧栏条目列表在筛选无匹配时显示 quiet 条
- **Today 关联洞察（demo 示例）：** **今日基础目标** 下可显示近 **30 天** 习惯完成度高/低日的平均支出对比，并链接复盘 **习惯与支出** 散点图；**心情** 卡下显示心情较好/较低日的平均支出对比，并链接复盘 **心情与支出** 散点图（与复盘页同一套数据）
- 语音转写与 AI 整理，并在保存前编辑确认
- 本周目标、清单、本周输出和历史归档；无周目标、空白本周复盘与长期目标空态使用 hairline 插画与 **添加第一个本周目标** / **开始写本周复盘** / **添加长期目标** 主按钮；**当前周** 页头可显示与 Today 相同的 **近 30 天习惯与支出** 软提示（链接复盘 **习惯与支出** 散点）；**本周 · 数据洞察** 第五格 **本周支出**（周一至今天，可点进记账）并显示 **较上周同期** 对比提示；**专注时长** 格显示本周有日记或事件记录的天数及 **较上周同期** 天数对比；**完成率** 格显示习惯完成率 **较上周同期** 百分点对比
- 月度复盘、习惯趋势对比、折线图与柱状图；无习惯分数、指标对比、明细表与空白月度复盘时用 hairline 空态与 **去习惯页添加** / **去 Today 打卡** / **开始写复盘** 等主按钮；**本月支出摘要** 的支出数字下显示 **较上月同期** 对比提示；点 **支出** / **收入** / **结余** 数字（或 **打开记账**）会带着当前复盘月份进入 **记账**；本月已有支出但散点图数据不足时，显示 quiet 空态与三枚可点 pill（**记录心情** / **完成习惯** / **记一笔支出**）及 **去 Today 记录**
- 记账页保留紧凑的近 12 个月收支图，点月份切换整页；构成卡可翻转查看支出、收入类别和主要付款方；退款与报销统一抵减支出，收入面只显示退款说明。空账户不显示筛选标签。固定开销用简洁行、订阅用卡片，已确认项目和候选均可移组，偏好随账本保存和同步。回顾页提供近 12 个月／全部历史分析、所选月分类金额与月均及差额、带坐标说明的每日支出和含义明确的固定开销开关。
- 固定开销与订阅按所选月份显示实际扣款，仅在金额不同时附上约定金额，并列出本月已扣与每月预估。信用卡缺账月份会明确提示并可进入导入；补齐前还款暂按支出计。点击记录详情、固定开销或订阅行的商户图标，可搜索品牌、选择类别图形或首字母，也可恢复默认；同一商户统一更新，刷新和备份导入后保留（备份格式 4）。
- **记账：** **今日 → 今日支出** 点金额弹出 **快速记账**（备注 + 自动分类 chip、最近几笔、进入完整统计）；**记账页** 聚焦月度概览（录入、收支构成、固定开销、订阅、精简交易列表；展开其他日期时分组 **FLIP** 动效）；侧栏换页支持 **View Transitions** 方向淡入（减弱动效时自动降级）；**根据备注自动分类**（中/英/德关键词，改一次会记住），类别按饮食、居住、健康与保险、休闲与订阅、金融**分组**，用同一个选择器，并在设置里管理；侧栏 **今日 → … → 记账 → 复盘**（Mac **⌘5**）；**M** 聚焦录入 — `state.ledger` 随备份与云同步
- 在记账页顶部选择一个、多个或全部账户，选择仅保存在本设备，并统一作用于月度统计、分类、历史和明细。所选账户之间的转账隐藏，跨出所选范围的转账显示为资金流入或流出。存在已导入的信用卡账户时，还款记作转账，消费只计一次；确认的持有人姓名跨次导入保留。交易详情显示自动分类依据，手动编辑后清除。
- 每月导入账单后，**待分类**跟随所选账户，默认按周一至周日展示最近两个有流水月份；更早流水归入一条折叠的**更早 · N**，不计入徽标。选择类别（包括「其他」）即可移出队列并记住商户，还可明确一键应用到该商户同为支出或同为收入的其他待分类流水。收入分为**固定收入**和**其他收入**，两者都计入总收入；每笔历史入账按当时判断，同一付款方、同一币种在前后各两个月内另有至少两个月金额相近（±10%），即计为固定收入。**设置 → 固定收入与订阅**列出最近四个账单月仍活跃的来源及手动添加项，支持开关、从已有流水添加商户、移除或忽略。银行订阅选择保存在设置中，按币种和金额分别管理，不会生成自动记账模板；现有手动模板保留原记账流程。
- 记账显示内置品牌标志并识别更多账单商户别名。本人账户转入且注明生活费的入账计入其他收入，旧的自动转账分类也会修正。购物、超市和餐饮不再列为订阅候选。编辑记录 → 显示名称可统一修改该商户过去和未来记录的名称；清空可恢复自动命名。
- **可选 AI 整理（网页与 Mac）：** 记账 → 设置可保存自己的 DeepSeek 密钥（默认关闭），提供测试连接、忘记密钥及整理商户名称。仅把去重、去敏后的商户/收款方与备注文字分批发送到位于中国的 DeepSeek 服务器，每批最多 200 条；不发送金额、日期、账号、IBAN 或已知持有人姓名。密钥只存在本机 localStorage，不进入账本、同步和备份导出。待分类 → 用 AI 建议先预览短名称和类别，勾选后应用，并可撤销一次；原始备注保留在编辑记录中。整理全部商户名称不会改类别，也不会后台自动请求；自定义类别名称留在本机，仍可在预览里选择。
- 经过验证的 JSON 备份、引导式恢复以及早期导出格式兼容
- 英文、简体中文和德语界面
- 浅色、深色和跟随系统模式
- 可安装 PWA 与离线应用外壳
- 可选的 Apple Silicon macOS 应用，支持纯本机与连接自有云端两种模式
- 可选的 Cloudflare Access + D1 跨设备同步
- 可选的只读 Google 日历，最多连接两个账号
- 心情颜色日历与可切换的完成度热力图
- Cloudflare 版本的私人照片记忆（支持 JPEG、PNG、WebP、HEIC、HEIF）、时间轴和按月 `.llmedia` 照片备份
- 桌面侧边栏中的精简长期待办
- 面向中国大陆的腾讯云 CloudBase 私有同步
- 面向电脑与手机的响应式 Apple 风格界面

<details open>
<summary><strong>Life Ledger 2.0 带来了什么</strong></summary>

- **今日变成卡片工作台。** 天气（逐小时曲线）、心情、基础目标、习惯热力图、专注、近期节律、月历、照片墙、日程都是卡片，在「编辑卡片」里可以添加、删除、拖动、调整大小，布局会保存；首次进入 Today 会在「编辑卡片」上方显示可关闭的组件库引导。编辑后点「完成」时，工具栏与「编辑卡片」按钮会有短促的成功动效。
- **所有页面重新设计。** 本周（复盘、已完成、目标）、长期（多个阶段并排）、时间轴（日度/周度/月度、照片、日历，任何一天都能打开编辑）、月度复盘、习惯设置统一成一套设计和动效。
- **本地版从空白开始。** 纯本地网页版、Mac 应用和安卓版打开都是空的，绝不把示例数据混进你的记录；还留着旧版虚构示例的设备，下次打开时会自动清掉。示例出现之前用过本地版？之前的记录已存成这个浏览器里的备份，「设置 → 恢复之前的本机记录」一键换回来。
- **语言切换完整。** 界面、弹窗、无障碍标签和示例数据都会即时切换为英文、简体中文或德语。
- **设置集中。** 外观（浅色/深色/跟随系统）和字体都在设置里，默认使用苹果系统字体。
- **联网版底层不变。** Cloudflare Access、D1 同步、照片和只读 Google 日历保持原样，无需迁移。

需要旧版本？标签 `v1.3.0` 一直保留，见 [回退到 1.3](.github/releases/v2.0.0.md#roll-back-to-13)。

[查看完整的 2.0 发布说明 →](https://github.com/zubin-li/life-ledger-deep-review/releases/tag/v2.0.0)

</details>

## 产品展示

<table>
  <tr>
    <td width="50%"><img src="docs/images/demo-preview/zh-desktop/zh-02-week-v6.png" alt="本周：复盘、已完成与目标" /></td>
    <td width="50%"><img src="docs/images/demo-preview/zh-desktop/zh-03-horizon-v6.png" alt="长期：多个阶段并排" /></td>
  </tr>
  <tr>
    <td><strong>每周方向</strong><br />本周复盘和实际完成的事放在一起，目标像清单一样安静地排着。</td>
    <td><strong>长期视野</strong><br />多个阶段并排展示，每个阶段有自己的计划和步骤，方向一直看得见。</td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/demo-preview/zh-desktop/zh-07-timeline-v6.png" width="78%" alt="中文私人心情、复盘与照片时间轴" />
</p>
<p align="center"><strong>私人的记忆线。</strong> 按日、周、月向下阅读；任何一天都能打开编辑，照片只是偶尔的注脚。</p>

<p align="center">
  <img src="docs/images/demo-preview/zh-desktop/zh-08-ledger-v21.png" width="78%" alt="记账：月览、分类与快速录入" />
</p>
<p align="center"><strong>内置记账。</strong> 快速录入、多银行 CSV 与 Amex XLSX 批量导入、分类预算，并与今日卡片和月度复盘联动。每个文件可确认账户，预览重叠去重与转账配对结果，整批导入或一次撤销。</p>

<p align="center">
  <img src="docs/images/demo-preview/zh-mobile/zh-01-today-v6.png" width="22%" alt="手机版今日卡片" />
  <img src="docs/images/demo-preview/zh-mobile/zh-08-ledger-v21.png" width="22%" alt="手机版记账" />
  <img src="docs/images/demo-preview/zh-mobile/zh-07-timeline-v6.png" width="22%" alt="手机版时间轴" />
  <img src="docs/images/demo-preview/zh-mobile/zh-04-monthly-review-v6.png" width="22%" alt="手机版月度复盘" />
</p>

<p align="center"><strong>为各种屏幕设计。</strong> 卡片在手机上自动排成一列，底部导航，编辑模式支持触控。</p>

<p align="center"><a href="docs/SHOWCASE.zh-CN.md"><strong>查看完整的桌面与手机产品展示 →</strong></a></p>

<sub>截图使用三个月的虚构示例数据，不包含任何真实个人记录。</sub>

## 选择使用方式

| 方式 | 适合谁 | 必须买域名 | 起步费用 |
|---|---|---:|---:|
| 仅本机 PWA | 单设备、无需配置 | 否 | 0 元 |
| 完整 Cloudflare 版 | 国际网络环境下自托管，同步、AI 语音、照片与可选日历 | 否 | 免费额度内 $0；R2 需绑定付款方式 |
| 腾讯云 CloudBase | 中国大陆访问与跨设备同步 | 个人体验不需要 | 免费体验环境 |
| macOS 桌面 MVP（Tauri） | 原生 Mac 外壳 + 本机/云端二选一 | 否 | 本地构建 |

### 1. 立即使用——无需配置

在现代浏览器中打开 **[Life Ledger 仅本机版](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=zh)**。不需要账户、下载、终端、Node.js 或云端配置。

打开后是空白的。如果你在 2.0 之前用过本地版，之前的记录没有被删除：它们存成了这个浏览器里的备份，「设置 → 恢复之前的本机记录」会把它们换回来。

记录会自动保存在当前设备的当前浏览器中。手机上可通过浏览器菜单选择**添加到主屏幕**或**安装应用**，获得全屏 PWA 体验，并让应用外壳可以离线打开。

更换设备、浏览器或浏览器资料前，请打开**备份与恢复**，选择**全部历史**并导出，把 JSON 文件私下转移到新设备后再恢复。相同网址不会让两台设备自动同步；需要实时跨设备同步时，请选择下面的 Cloudflare 或 CloudBase 方案。完整说明见[备份与恢复指南](docs/backup-and-restore.zh-CN.md)。

#### 电脑离线预览

GitHub ZIP 仍可用于查看源代码和电脑端预览：点击 **Code → Download ZIP**，解压后打开 `OPEN-LIFE-LEDGER.html`。直接文件模式会主动关闭 PWA 安装、Service Worker 缓存和云同步，不建议把它作为 iPhone 或 Android 的长期记录方式。

如果希望使用更稳定的浏览器本地域名，同时又不安装项目依赖，可以在仓库目录运行一个轻量本地服务器：

```bash
python3 -m http.server 4173 --directory public
```

然后打开 `http://localhost:4173`。

### 2. 开发者模式

```bash
git clone https://github.com/zubin-li/life-ledger-deep-review.git
cd life-ledger-deep-review
npm install
npm run dev
```

打开 Wrangler 显示的本地网址。首次启动会建立本地 D1 结构；这个模式主要用于修改 Worker API 或测试 D1 集成。

### 3. 建立自己的 GitHub 副本

点击 GitHub 页面上的 **Use this template**。生成的新仓库拥有独立历史，可以自行修改，不会把任何个人数据分享给本项目。

### 4. 使用 Cloudflare 部署

点击上面的 **Deploy to Cloudflare**。Cloudflare 会把公开仓库复制到你的账号，引导你创建或绑定完整版本使用的 Worker、D1 数据库和私有 R2 照片桶，再执行初始化并完成部署；已有资源必须复用。第一次启用 R2 会建立按量计费订阅：确认页当前即时费用为 $0，正常个人使用预计可留在免费额度内，但超额后会计费；应用内的容量和操作次数保护并不是 Cloudflare 账户级消费硬上限。

部署完成后启用 Cloudflare Access：

1. 进入 Cloudflare 的 **Workers & Pages**。
2. 打开新建的 `life-ledger-deep-review` Worker。
3. 进入 **Settings → Domains & Routes**。
4. 在 `workers.dev` 地址旁点击 **Enable Cloudflare Access**。
5. 只允许你自己的邮箱或可信任的家庭成员。
6. 复制 Access 应用的 **Application Audience (AUD) Tag**。
7. 在 Worker 的 **Settings → Variables and Secrets** 中添加：`TEAM_DOMAIN` 填写 `https://<你的团队名>.cloudflareaccess.com`，`POLICY_AUD` 填写刚才复制的 AUD。
8. 打开应用并完成一次验证，之后云同步会使用经过验证的 Access 身份。

同一次部署会自动包含“快速记录”使用的 Workers AI 绑定。为了让个人免费使用更可控，每个账号每天最多处理 3 段、累计 20 分钟的录音，单次最长 10 分钟。Cloudflare 的免费额度和价格可能调整；如果要开放给多人使用，请先查看自己的 Cloudflare 用量面板。

完整 Cloudflare 版本会把压缩后的照片记忆保存在自己的私有 R2 存储中，并可选择以只读方式连接 Google 日历。Google 日历需要使用者创建自己的 OAuth 网页客户端，并配置四个 Cloudflare Secret；仓库不会内置或共享任何 Google 凭据。完整步骤、R2 费用边界和隐私边界见[自托管说明](docs/self-hosting.zh-CN.md)。

完整步骤请看[自托管说明](docs/self-hosting.zh-CN.md)和[Cloudflare Access 设置](docs/cloudflare-access.zh-CN.md)。如果交给编码代理部署或升级，直接复制[一次性 Codex 部署提示词](docs/deploy-with-codex.zh-CN.md)；它会先盘点并复用已有资源，在 R2 计费确认处暂停，并在报告成功前逐项验收。

### 5. 在中国大陆使用腾讯云 CloudBase 部署

CloudBase 是本项目推荐的中国大陆方案：网页、邮箱验证码身份认证和文档型数据库都位于部署者自己的腾讯云环境中。

个人自用可以直接使用系统分配的 `*.tcloudbaseapp.com` 地址，开始阶段不需要购买域名，也不需要为自己的域名办理 ICP 备案。截至 2026 年 8 月，免费体验环境每月提供 3000 资源点，不支持按量付费，因此不会因超出免费额度自动扣费；它需要每 6 个月手动续期，未来政策仍以腾讯云官方页面为准。

仓库已经包含完整的可运行实现：

- 当前 CloudBase CLI 使用的 `cloudbaserc.json`；
- 基于 CloudBase Web SDK v3 的同步适配器；
- Git 部署构建命令 `npm run build:cloudbase`；
- 本地一条命令部署 `npm run deploy:cloudbase`。

首次只需在自己的控制台完成三项安全配置：创建免费文档数据库环境、开启邮箱验证码、创建 `life_ledger_states` 并选择**仅创建者可读写**。这三步涉及账户管理权限，不能安全地放到网页代码中自动执行，否则就必须暴露管理员密钥。

请按[中国大陆 CloudBase 完整部署指南](docs/cloudbase-china.zh-CN.md)操作；英文说明见 [Mainland China deployment guide](docs/cloudbase-china.md)。

### 6. Life Ledger Mac 版 3.0

从 **[Mac 3.1.0 发布页](https://github.com/zubin-li/life-ledger-deep-review/releases/tag/mac-v3.1.0)** 下载 `Life-Ledger-3.1.0-mac-arm64.zip`（Apple 芯片），解压后把 **Life Ledger** 拖进"应用程序"。应用没有经过苹果公证，第一次打开时到 **系统设置 → 隐私与安全性 → 仍要打开**。

- **本机模式**：不用账号、不用配置，记录只在这台 Mac 上。
- **连接云端**：连接你自己的部署（上面第 4 种方式），用邮箱验证码登录。记录、照片、名称和头像在 Mac、浏览器和手机上都一样。

随时可以在 **设置 → 数据 → 切换到同步模式 / 切换到本机模式** 里换模式（网页版也有）。五分钟教程：[Mac 联网版配置](docs/macos-cloud.zh-CN.md)。构建说明：[docs/macos-desktop.md](docs/macos-desktop.md)。

**快捷键：** 菜单栏 **显示 → 记账**（**⌘5**），**显示 → 洞见**（**⌘8**）；任意页面按 **M** 打开 **记账** 并聚焦快速录入（与网页本地版相同）。

## 洞见导入

**洞见**页只在云端工作区里。本机网页和 Mac 应用的本地窗口不显示这一页。它收纳外部工具生成的每周卡片（例如读取截图或笔记的脚本）。在页面的**导入**按钮选择 JSON 文件，它会和其他数据一起同步。每张卡片可以标成同意、存疑或已行动；再次导入同一周会替换卡片，但保留你的标记。最多三张 `"top": true` 的卡片出现在本周页的「本周洞察」里。

```json
{"format": "life-ledger-insights", "version": 1, "week": "2026-W46",
 "items": [{"id": "w46-01", "title": "…", "core": "…", "category": "Career", "credibility": "Research-backed", "top": true,
   "quote": "…", "review": {"verdict": "部分成立", "flaws": ["孤例外推"], "generalisation": "…", "boundary": "…"},
   "fact_check": {"status": "verified", "note": "…", "url": "https://…"}}]}
```

只要求 `id` 和 `title`。每条可以带 `"images": [{"name": "…", "data": "data:image/jpeg;base64,…"}]`；图片和照片墙存在一起（云端版在你的私有存储；本地和 Mac 在这台设备）。超过 1 MB 的文件导入时会缩到几百 KB。洞见页按周分组（新的在前，带日期）；一个开关可以不按周显示。

## 数据归属

```text
浏览器 / 已安装的 PWA
   ├── localStorage     即时本地保存
   ├── JSON 备份        验证导出 + 引导恢复
   └── 可选的身份验证同步
            ├── Cloudflare Worker → 你自己的 D1
            └── CloudBase Web SDK → 你自己的文档集合
```

云同步不是必需功能。仅本机版在每台设备和每个浏览器资料中各自保存一份数据；清理网站数据可能删除记录，因此应保留带日期的完整备份。Cloudflare 方案验证 Access JWT 后写入 D1；CloudBase 方案使用登录会话和“仅创建者可读写”的集合权限。日记内容没有进行应用层端到端加密，因此相应云账户的管理员可以查看自己数据库中的记录。保存敏感信息前请阅读 [PRIVACY.md](PRIVACY.md)。

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm run dev` | 执行本地迁移并启动 Wrangler 开发环境 |
| `npm test` | 执行语法、隐私标记、结构和 Worker 测试（不含 Playwright） |
| `npm run test:browser` | Money / Today / 复盘等 Playwright 浏览器检查 |
| `npm run check` | 快速检查仓库 |
| `npm run build:cloudbase` | 使用 `TCB_ENV_ID` 与 `TCB_ACCESS_KEY` 构建 CloudBase 发布文件 |
| `npm run deploy:cloudbase` | 构建并部署到腾讯云 CloudBase 静态网站托管 |
| `npm run db:migrations:apply` | 对远程 D1 执行数据库迁移 |
| `npm run deploy` | 执行迁移并部署到 Cloudflare |

开发和部署命令需要 Node.js 20 或以上版本；直接本地使用不需要安装 Node.js。

## 项目结构

```text
public/       浏览器应用、PWA、同步适配器和视觉资源
src/          Cloudflare Worker API 与静态资源路由
migrations/   D1 数据库结构
scripts/      仓库检查与 CloudBase 构建/部署工具
tests/        轻量 Worker 测试
docs/         自托管和数据说明
.github/      CI 与 Issue 模板
```

## 费用预期

Life Ledger 面向个人或小型家庭使用，两种云方案都运行在部署者自己的账户中。正常个人记录量预计能留在免费额度内，但云厂商的规则和价格可能变化。

中国大陆方案目前可使用一个每月 3000 资源点的 CloudBase 免费体验环境；它不支持按量付费，需要每 6 个月手动续期。系统默认域名被官方定位为开发/测试用途；只有以后面向公众正式运营，才需要自有域名、满足条件的付费环境和 ICP 备案。详见[费用与域名决策表](docs/cloudbase-china.zh-CN.md#费用与域名决策)。

## 后续计划

- [可打印、可保存为 PDF 的周度与月度报告](https://github.com/zubin-li/life-ledger-deep-review/issues/2)
- [保护隐私的 AI 架构](https://github.com/zubin-li/life-ledger-deep-review/issues/3)与[可编辑的阶段复盘草稿](https://github.com/zubin-li/life-ledger-deep-review/issues/4)
- [可持续维护的全平台 App 路线](https://github.com/zubin-li/life-ledger-deep-review/issues/1)
- 更安全的编辑冲突处理、长期数据扩展、无障碍测试与社区翻译

完整的优先级、隐私边界和明确不做的事项，请参阅[产品路线图](docs/ROADMAP.md)。路线图表达的是产品方向，不代表已经承诺发布日期。

## 参与贡献

Life Ledger 正在寻找关注本地优先软件、谨慎使用 AI、全平台体验、数据可视化、无障碍和多语言设计的贡献者。

- 从带有 [`help wanted`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) 标签且范围清晰的任务开始。
- 第一次参与时，可以选择 [`good first issue`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)。
- 开放式产品想法请放在 [Discussions](https://github.com/zubin-li/life-ledger-deep-review/discussions)，明确的开发任务请使用 Issues。

提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md)和[更新记录](CHANGELOG.md)。不要在公开 Issue 中上传私人日记导出文件。

## 开源协议

Life Ledger 使用 [MIT License](LICENSE)。改编的 Lucide 图标路径说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
