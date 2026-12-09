# Coinly — 轻量智能记账 App（iPhone 桌面版 PWA + 原生 iOS 双模式）

Coinly 是一款基于 **Expo (React Native) + TypeScript** 开发的个人记账应用。核心记账体验对标 **iCost**，内置 **DeepSeek 及任意 OpenAI 兼容模型 API 的截图识别记账引擎**，现同时支持 **iPhone 桌面版（PWA）** 与 **原生 iOS / App Store 打包**。

---

## 核心功能

- **极速记账（对标 iCost）**
  - 支出 / 收入 / 转账三合一弹窗，支持内置 `+` / `-` 计算器键盘、触感反馈与「再记」连记模式。
  - 按日分组流水、本月总支出/收入/结余汇总、月度预算进度条。
  - **明细视图 & 日历视图**双切换，支持关键词实时搜索（商户、备注、分类、账户）。
- **多维图表统计**
  - 按周 / 按月 / 按年切换与周期翻页，支持支出/收入切换。
  - SVG 环形占比图 + 每日/每月趋势柱状图 + 分类排行（点击分类可钻取具体账单）。
- **多账户资产管理**
  - 净资产、总资产、总负债实时汇总（支持小眼睛一键隐私隐藏）。
  - 微信、支付宝、储蓄卡、现金、信用卡、理财账户分组管理，支持账户间转账与余额直接校准。
- **多账本、预算与自定义分类**
  - 支持日常/旅行/家庭等多账本隔离、账本总预算与分分类月度预算、自定义收支分类图标与颜色。
- **AI 截图识别记账（亮点功能）**
  - 支持 **DeepSeek Flash（原生视觉识图）**、通义千问 VL、智谱 GLM-4V、OpenAI GPT-4o-mini、火山豆包及任意 OpenAI 兼容接口（并内置 `/api/proxy` 自动处理浏览器跨域）。
  - 支持 **相册单张/批量选图**、**粘贴剪贴板截图**、**相机拍照识票**、**粘贴账单文本**。
  - 单张消费列表长截图可一次识别多笔账单，自动匹配分类与账户并检测疑似重复账单，核对后一键批量入账。
- **iPhone 桌面版（PWA）与自动热更新**
  - 零年费、免 Mac、免苹果审核：用 iPhone Safari 打开网址并 **「添加到主屏幕」**，即可像原生 App 一样全屏运行、独立切换、持久保留本地账单与 API Key。
  - **自动接收更新**：每次我修改代码并重新构建部署后，手机端打开 App 会自动检测 `version.json`，顶部弹出 **「发现新版本 · 点击立即更新」**（或在「我的 → 检查新版本更新」手动触发），点击即可无缝升级，本地账单数据不丢失。
- **导入导出与隐私安全**
  - 支持 JSON 全量备份与恢复（严格不含 API 密钥）、UTF-8 BOM CSV 导出（Excel 打开不乱码）及 CSV 导入。

---

## 一、iPhone 桌面版（PWA）部署与安装教程（推荐，零费用）

### 1. 免费上线获得 HTTPS 链接（任选其一，推荐 Cloudflare Pages 或 Vercel）

- **方式 A：Cloudflare Pages（国内直连速度较快、免费且支持内置 `/api/proxy`）**
  1. 将本项目推送到你的 GitHub 仓库（或直接用 Cloudflare Dashboard 上传 `dist/` 文件夹，其中包含 `functions/api/proxy.ts`）。
  2. 在 Cloudflare Pages 新建项目：
     - Build command：`npm run build:web`
     - Build output directory：`dist`
  3. 部署完成后会得到一个 `https://xxx.pages.dev` 链接。

- **方式 B：Vercel（已内置 `vercel.json` 与 `api/proxy.js`）**
  1. 将本项目推送到 GitHub 后在 Vercel 一键导入仓库，无需额外配置（`vercel.json` 已配好构建命令与路由）。
  2. 部署完成后会得到一个 `https://xxx.vercel.app` 链接（可绑定自定义域名方便国内直连）。

- **方式 C：本机局域网临时体验**
  ```bash
  npm run build:web
  npm run serve:web
  ```
  终端会打印局域网地址（例如 `http://192.168.1.x:4173`），同一 Wi-Fi 下 iPhone Safari 打开即可体验。（注：浏览器剪贴板读取等部分系统权限仅在 HTTPS 域名下完整开放。）

### 2. 在 iPhone 上安装到主屏幕

1. 用 iPhone 自带的 **Safari 浏览器** 打开你的 HTTPS 链接。
2. 点击底部工具栏的 **「分享」** 图标（方框带向上箭头）。
3. 向下滑动点击 **「添加到主屏幕」** → **「添加」**。
4. 桌面会出现 **Coinly** 图标，点击即可全屏独立运行！

### 3. 日常如何接收我修改后的代码更新

1. 你在使用过程中随时把需求或问题发给我，我修改代码并重新构建（`npm run build:web`）。
2. 代码推送/部署到托管平台后，你下次在 iPhone 上打开 **Coinly** 时，顶部会自动提示 **「发现新版本 · 点击立即更新」**（也可去底部 **「我的」→「检查新版本更新」**），点一下即可更新到最新版，**已记账单和 API Key 全部保留**。

---

## 二、配置 DeepSeek 截图识别记账

1. 打开 Coinly → 底部 **「我的」** → **「AI 模型与 API 配置」**。
2. 默认已内置 **DeepSeek Flash（视觉识图）**：
   - Base URL：`https://api.deepseek.com/v1`
   - Model：`deepseek-flash`
3. 填入你的 DeepSeek API Key，点击 **「测试连接」** 验证通过后点击 **「保存并启用」**。
4. 回到账单页右上角点击 **「AI识图」**，即可选择支付截图或粘贴图片自动记账。

---

## 三、未来如需上架苹果 App Store（EAS Build）

原有的原生 iOS 工程与 `eas.json` 已完整保留，未来若决定购买 Apple Developer 账号（\$99/年）正式上架：

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile preview     # TestFlight 测试包
npx eas-cli@latest build --platform ios --profile production  # App Store 正式包
```

---

## 四、常用开发与验证命令

```bash
npm run build:web     # 生成版本号并构建 PWA 到 dist/
npm run serve:web     # 本地静态托管 dist/ 预览
npm test              # 运行全部单元测试
npx tsc --noEmit      # TypeScript 严格类型检查
npx expo lint         # 代码规范检查
```
