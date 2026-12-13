# Life Ledger · 使用与参考指南

[← 返回首页](../README.zh-CN.md) · [看完整画廊](SHOWCASE.zh-CN.md) · [隐私](../PRIVACY.md)

## 选择使用方式

| 方式 | 适合谁 | 必须买域名 | 起步费用 |
|---|---|---:|---:|
| 仅本机 PWA | 单设备、无需配置 | 否 | 0 元 |
| 完整 Cloudflare 版 | 国际网络环境下自托管，同步、AI 语音、照片与可选日历 | 否 | 免费额度内 $0；R2 需绑定付款方式 |
| 腾讯云 CloudBase | 中国大陆访问与跨设备同步 | 个人体验不需要 | 免费体验环境 |
| macOS（Apple Silicon） | 本机工作区或 Cloudflare | 否 | 免费 |

### 1. 立即使用——无需配置

在现代浏览器中打开 **[Life Ledger 仅本机版](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=zh)**。不需要账户、下载、终端、Node.js 或云端配置。

打开后是空白的。如果你在 2.0 之前用过本地版，之前的记录没有被删除：它们存成了这个浏览器里的备份，「设置 → 恢复之前的本机记录」会把它们换回来。

记录会自动保存在当前设备的当前浏览器中。手机上可通过浏览器菜单选择**添加到主屏幕**或**安装应用**，获得全屏 PWA 体验，并让应用外壳可以离线打开。

更换设备、浏览器或浏览器资料前，请打开**备份与恢复**，选择**全部历史**并导出，把 JSON 文件私下转移到新设备后再恢复。相同网址不会让两台设备自动同步；需要实时跨设备同步时，请选择下面的 Cloudflare 或 CloudBase 方案。完整说明见[备份与恢复指南](backup-and-restore.zh-CN.md)。

除了全部历史 JSON，还要按月导出照片 `.llmedia`。请另存洞见原始材料。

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

点击 [**Deploy to Cloudflare**](https://deploy.workers.cloudflare.com/?url=https://github.com/zubin-li/life-ledger-deep-review)。Cloudflare 会把公开仓库复制到你的账号，引导你创建或绑定完整版本使用的 Worker、D1 数据库和私有 R2 照片桶，再执行初始化并完成部署；已有资源必须复用。第一次启用 R2 会建立按量计费订阅：确认页当前即时费用为 $0，正常个人使用预计可留在免费额度内，但超额后会计费；应用内的容量和操作次数保护并不是 Cloudflare 账户级消费硬上限。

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

完整 Cloudflare 版本会把压缩后的照片记忆保存在自己的私有 R2 存储中，并可选择以只读方式连接 Google 日历。Google 日历需要使用者创建自己的 OAuth 网页客户端，并配置四个 Cloudflare Secret；仓库不会内置或共享任何 Google 凭据。完整步骤、R2 费用边界和隐私边界见[自托管说明](self-hosting.zh-CN.md)。

完整步骤请看[自托管说明](self-hosting.zh-CN.md)和[Cloudflare Access 设置](cloudflare-access.zh-CN.md)。如果交给编码代理部署或升级，直接复制[一次性 Codex 部署提示词](deploy-with-codex.zh-CN.md)；它会先盘点并复用已有资源，在 R2 计费确认处暂停，并在报告成功前逐项验收。

### 5. 在中国大陆使用腾讯云 CloudBase 部署

CloudBase 是本项目推荐的中国大陆方案：网页、邮箱验证码身份认证和文档型数据库都位于部署者自己的腾讯云环境中。

个人自用可以直接使用系统分配的 `*.tcloudbaseapp.com` 地址，开始阶段不需要购买域名，也不需要为自己的域名办理 ICP 备案。截至 2026 年 8 月，免费体验环境每月提供 3000 资源点，不支持按量付费，因此不会因超出免费额度自动扣费；它需要每 6 个月手动续期，未来政策仍以腾讯云官方页面为准。

仓库已经包含完整的可运行实现：

- 当前 CloudBase CLI 使用的 `cloudbaserc.json`；
- 基于 CloudBase Web SDK v3 的同步适配器；
- Git 部署构建命令 `npm run build:cloudbase`；
- 本地一条命令部署 `npm run deploy:cloudbase`。

首次只需在自己的控制台完成三项安全配置：创建免费文档数据库环境、开启邮箱验证码、创建 `life_ledger_states` 并选择**仅创建者可读写**。这三步涉及账户管理权限，不能安全地放到网页代码中自动执行，否则就必须暴露管理员密钥。

请按[中国大陆 CloudBase 完整部署指南](cloudbase-china.zh-CN.md)操作；英文说明见 [Mainland China deployment guide](cloudbase-china.md)。

### 6. macOS

[从最新发布页下载 Apple 芯片版本。](https://github.com/zubin-li/life-ledger-deep-review/releases/latest) · [Mac + Cloudflare](macos-cloud.zh-CN.md)

## 银行账单导入

在**记账 → 导入银行账单**选择支持的银行 CSV 或德国运通 XLSX。先核对预览中的账户、日期、重复记录和转账，再确认导入。如果某类支出比预想的高，点进分类逐笔查看。导入无需 AI 密钥。

**可选的 AI 分类**：导入不依赖 AI。填入自己的 AI 密钥即可，任何兼容 OpenAI 接口的服务都行（OpenAI、Gemini、DeepSeek、通义千问、Kimi、Mistral、OpenRouter 已预置：选服务商、选模型、贴上密钥；其他服务填上地址也能用）。每月导入后，AI 会理顺商户名称、填好有把握的分类，其余留给你选。去重打码的商户、收款人和备注文字会发给你选的服务，备注仍可能识别个人。AI 的改动都可以撤销。密钥只保存在当前浏览器，不进入同步或备份。

## 洞见导入

在 **Cloudflare 工作区 → 洞见 → 导入**选择外部工具生成的 JSON。应用展示原始材料和分析，不会自动从截图生成判断。重新导入同一周会替换该周卡片。最多三条 `top` 卡片会出现在本周页。

```json
{
  "format": "life-ledger-insights",
  "version": 1,
  "week": "2026-W48",
  "items": [
    {
      "id": "reading",
      "title": "合上书",
      "core": "回忆三个要点。",
      "category": "洞见",
      "top": true
    }
  ]
}
```

每张卡片必填 `id` 和 `title`，同一周的 ID 不重复。可选图片保存在工作区的私有 R2 存储桶。

`"images": [{"name":"note.jpg","data":"data:image/jpeg;base64,…"}]` · `capturedAt` (YYYY-MM-DD) · `quote` · `review` (`verdict`, `flaws`, `boundary`, `meaning`) · `fact_check` (`status`, `note`, `url`)

## 数据归属

同步不能代替备份。Cloudflare 的访问控制不是端到端加密，管理员可能读取数据。可选语音录音交给 Workers AI 处理，保存后才将草稿写入日记。Google 日历仅限 Cloudflare，需授权，只读。

本机记录保存在当前浏览器资料中。清理网站数据或换设备前，请先导出完整备份。需要同步时，可以部署自己的服务。 [IndexedDB](../public/state-store.js) · [备份与恢复](backup-and-restore.zh-CN.md) · [Cloudflare](self-hosting.zh-CN.md) · [CloudBase](cloudbase-china.zh-CN.md)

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

部署前请核对当前额度、续期条件和域名要求。详见[费用与域名决策表](cloudbase-china.zh-CN.md#费用与域名决策)。
