[异锁之心](../README.md)　/　Cloudflare Pages

# 网页联机

正式域名打开后，主持人从左上角「联机房间」进入「主持开团」，点「创建房间」，把邀请发给玩家。双方只用浏览器。玩家第一次入座、车卡同步和续团见[联机房间](play.md#联机房间)。

## 首次发布

站点管理员需要一个 Cloudflare 账户和 Node.js 22 或更高版本。以下命令从仓库根目录执行。先确认 [Pages 项目名](../cloudflare/wrangler.jsonc) `dlh` 与自己的项目一致。若同名项目已有配置，先核对设置和绑定再发布。

### 1. 部署房间服务

```sh
cd cloudflare
npm ci
npx wrangler login
npm run deploy:signal
```

这个命令将 [SignalRoom](../cloudflare/signal/worker.js) 部署为 `dlht-room-signal`。Worker 关闭了独立公开入口，由同一账户的 Pages 项目通过 `ROOMS` 绑定访问。更改 Worker 名称时，同步调整 [Worker 配置](../cloudflare/signal/wrangler.jsonc) 的 `name` 和 [Pages 配置](../cloudflare/wrangler.jsonc) 的 `script_name`。参考 [Cloudflare 的 Durable Object 绑定说明](https://developers.cloudflare.com/pages/functions/bindings/#durable-objects)。

### 2. 部署 Pages

**使用 GitHub 自动发布**　将变更推到用于部署的仓库，在 Cloudflare 的 Workers & Pages 中创建或选择 Pages 项目，连接仓库。填写下面的[构建设置](https://developers.cloudflare.com/pages/configuration/build-configuration/)。

| 设置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 框架预设 | 无 |
| 根目录 | `cloudflare` |
| 构建命令 | `npm run build` |
| 输出目录 | `public` |
| Node.js | `NODE_VERSION=22` |

如果构建界面已读取 Wrangler 配置，沿用其中的输出路径和绑定。Pages 自动构建只更新网站。修改 `cloudflare/signal/` 后，先在 `cloudflare` 目录重新运行 `npm run deploy:signal`。日常修改桌面源码后，按[构建说明](development.md#桌面)更新并提交根目录的 `online.html` 和 `index.html`。

**保存设置后重新发布**　修改构建设置不会更新已上线的版本。请推送到生产分支或在控制台重新部署，确认构建日志中出现了 Pages Functions 编译步骤，再检查 `/room`。

**使用 Wrangler 直接发布**　已有 Pages 项目时，在 `cloudflare` 目录运行 `npm run deploy:pages`。新建直接上传项目可先运行 `npx wrangler pages project create dlh --production-branch main`。以后同时更新 Worker 和 Pages 可运行 `npm run deploy`。要让仓库推送触发自动构建，请在建站时选择 Git 集成。只拖拽静态文件会遗漏 `/room` 函数。参考 [Pages 直接上传说明](https://developers.cloudflare.com/pages/get-started/direct-upload/)。

### 3. 验收与续团

1. 到正式域名打开 `/room`，普通网页请求应得到 `426 WebSocket required`。出现桌面或 404 时，检查是否部署了 [Pages Function](../cloudflare/functions/room.js)。
2. 回到首页创建房间。用另一台设备打开邀请，申请入座，在主持端批准。确认调整生命后两端显示一致。
3. 关掉主持页。玩家端应显示「只读」。用原浏览器重开正式域名，玩家应自动回到原角色。

**固定使用一个正式域名。** 预览地址、`pages.dev` 地址、自定义域名和本地文件的浏览器存储彼此独立。房间按域名隔离。从旧地址迁移时，先在「联机房间」备份房间，关掉旧主持页，再在新地址从齿轮导入。换域名后重新发送邀请，玩家需重新入座。普通桌面备份不含房间凭据。主持私密备份请勿分享。

## 数据与网络

- [构建脚本](../cloudflare/build.mjs)只将桌面、旧入口、车卡器成品和站点规则放进 `public`。它会检查 [Pages 的单文件大小限制](https://developers.cloudflare.com/pages/platform/limits/#file-size)。不要将仓库根目录设为发布目录。
- 只有 `/room` 使用 Pages Function。每个房间由一个 Durable Object 协助交换 WebRTC 连接信息。服务在首帧校验主持凭据，使用 [WebSocket 休眠机制](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)保留活跃连接的路由。房间号由原主持凭据确定，所有人离开后仍可重新建立同一房间。
- 战役与座位保存在主持人的浏览器。公开桌面通过 WebRTC 传送，玩家端缓存最后一次收到的内容。清理浏览器数据前请做私密备份。Cloudflare 不托管战役数据库。
- 公网默认使用 `stun:stun.cloudflare.com:3478` 协助直连。受限网络可能需要 [TURN 中继](https://developers.cloudflare.com/realtime/turn/)。默认没有启用收费中继。可在信令 Worker 设置 `ICE_SERVERS` 为 JSON 数组覆盖默认配置，所有联网浏览器都会收到该数组。不要把长期密钥或 Cloudflare API 令牌放进去。需要临时凭据时，参考 [Cloudflare TURN 凭据说明](https://developers.cloudflare.com/realtime/turn/generate-credentials/)。
- 上线前根据开放范围配置访问限制和用量提醒。房间邀请允许申请入座，主持人批准后才发出桌面。

## 本机检查

在仓库根目录运行。测试需要 Edge 或可供 Playwright 使用的 Chromium，以及空闲的本机 8788 端口。

```sh
npm --prefix tools ci
npm --prefix cloudflare ci
npm --prefix cloudflare test
```

测试会打包页面、试编译 Worker 与 Pages Function，临时运行 Wrangler 和多个隔离的浏览器页面。仅手动预览可运行 `npm --prefix cloudflare run dev`，访问 [本机站点](http://127.0.0.1:8788/)。
