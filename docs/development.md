[异锁之心](../README.md)　/　开发与分发

# 构建与分发

仓库已经包含可用成品。普通使用直接打开根目录的 `index.html`，开发时再按修改范围构建。车卡器基于 [NorthOpen 的 DHSheet 分支](https://github.com/NorthOpen/DeadLockHeart-CharacterSheet)，源码和离线版都随仓库维护，无需再次克隆。

## 分发哪些文件

```text
index.html
DL卡片制作器.html
DeadLockHeart-CharacterSheet/
└── out/
    ├── 车卡器入口.html
    └── …保留整个目录
```

- **单文件**　只发 `index.html` 即可使用桌面、卡牌工坊和角色 JSON 导入。找不到车卡器时，桌面会隐藏相应入口。
- **完整版**　在同一层保留 `DeadLockHeart-CharacterSheet/out/` 和其中的全部文件，包括 `_next/`。这套相对路径同时供本地打开和静态托管使用。
- **兼容旧书签**　保留 `DL卡片制作器.html`。跳转会带上查询参数与锚点。
- **局域网联机**　主持端另带 `联机服务.cmd`、`tools/room.cjs`、`tools/package.json` 和 `tools/package-lock.json`。玩家通过邀请地址加载网页。

只分发所需文件，避免公开本地工作稿、依赖、浏览器备份和角色 JSON。迁移存档见[备份与迁移](play.md#备份与迁移)。

## 修改入口

| 工作内容 | 源文件 | 构建 |
| --- | --- | --- |
| 桌面、关系轴与倒计时 | [desk.js](../src/desk.js)、[desk.css](../src/desk.css)、[campaign.css](../src/campaign.css)、[symbols.js](../src/symbols.js) | 桌面 |
| 敌人模式、格子拖放与相对距离 | [range.js](../src/range.js)、[range.css](../src/range.css)、[table.js](../src/table.js) | 桌面 |
| 角色状态标记与规则 | [conditions.js](../src/conditions.js)、[conditions.css](../src/conditions.css)、[table.js](../src/table.js)、[app.js](../src/app.js) | 桌面 |
| 二元骰、主持人掷骰、恐惧与结算 | [roll.js](../src/roll.js)、[dice3d.js](../src/dice3d.js)、[dice.js](../src/dice.js)、[dice.css](../src/dice.css)、[弹窗样式](../src/desk-print.css) | 桌面，改动 [车卡读取接口](../src/sheet/bridge.ts) 时同时构建车卡器 |
| 主持人卡库、模板和出场阵容 | [host-cards.js](../src/host-cards.js)、[host-environment.js](../src/host-environment.js)、[host.js](../src/host.js)、[host.css](../src/host.css)、[roster.js](../src/roster.js)、[roster.css](../src/roster.css) | 桌面 |
| 战役存储、车卡同步、手牌与倾斜 | [table.js](../src/table.js)、[links.js](../src/links.js)、[boon.js](../src/boon.js)、[tilt.js](../src/tilt.js) | 桌面 |
| 联机同步、公开桌面、传输和房间面板 | [room.js](../src/room.js)、[room-state.js](../src/room-state.js)、[room-peer.js](../src/room-peer.js)、[room-panel.js](../src/room-panel.js)、[room.css](../src/room.css) | 桌面 |
| 工坊、卡面绘制、卡库与导出 | [页面模板](../src/index.template.html)、[app.js](../src/app.js)、[app.css](../src/app.css)、[workshop.css](../src/workshop.css) | 桌面 |
| 官方卡包与预设 | [packs.js](../src/packs.js)、[领域卡数据](../src/dlh-cards.json)、[firearms.js](../src/firearms.js)、[桌面卡牌接口](../src/sheet/cards.js) | 桌面 |
| 守护神主题与立体卡面 | [patrons.css](../src/patrons.css)、[card3d.css](../src/card3d.css)、[card3d.js](../src/card3d.js) | 桌面和车卡器 |
| 车卡器样式与嵌入组件 | [src/sheet](../src/sheet/)、[车卡器源码](../DeadLockHeart-CharacterSheet/) | 车卡器 |
| 背景、字体、图标和卡面 | [art](../art/README.md) | 按素材用途构建 |

### 桌面

在项目根目录使用 Python 3 和 Pillow 运行以下命令。

```sh
python -m pip install Pillow
python tools/build.py
```

脚本同时生成离线单文件 `index.html` 和引用 `art/` 的轻量网页 `online.html`，两份都要随源码提交。以仓库根目录为发布目录的 Pages 站点通过 `_redirects` 将首页内部改写到 `/online`，浏览器仍停留在原地址。专用的 Cloudflare 构建会直接以轻量版本作为首页。需要维护旧装备卡时，保留 `app.js` 中的兼容渲染器和原图标键，旧存档仍可能引用它们。

### 车卡器

只改了车卡器 CSS、主题图或字体时，可直接刷新现有离线版。

```sh
python tools/build_sheet.py --theme-only
```

更新 TypeScript、共享的 `card3d.js` 或车卡器源码时，使用 Node.js 和 pnpm 完整构建。首次运行或锁文件变化时安装依赖。

```sh
pnpm --dir DeadLockHeart-CharacterSheet install --frozen-lockfile --ignore-scripts
python tools/build_sheet.py
```

[bridge.py](../tools/bridge.py) 和 [equipment.py](../tools/equipment.py) 在构建期间接入存档通信、枪械与领域卡组件，结束后恢复原源码。构建结果写入 `out/`。`public/` 是车卡器的构建输入，`out/` 中的对应文件供离线版加载。这两处即使内容相同也要保留各自的路径。

## 联机服务

公网网页版本见 [Cloudflare Pages 部署与验收](cloudflare.md)。下面的步骤适用于局域网或自行托管的 Node.js 服务。

Windows 运行根目录的「联机服务.cmd」。命令行可在项目根目录执行以下命令。

```sh
npm --prefix tools ci
npm --prefix tools run room
```

[服务](../tools/room.cjs)提供桌面、离线车卡器和 `/room` WebSocket 信令。默认局域网启动器监听所有网卡的 8787 端口，供可信局域网使用。主机用原来的文件入口，或访问 [本机入口](http://127.0.0.1:8787/)。两个地址分别存档。文件入口固定连接本机 8787，网页入口连接同一站点。只在本机使用时运行 `node tools/room.cjs`。

- **多网卡**　检查启动时输出的玩家入口。若选到虚拟网卡，在 PowerShell 中设置 `$env:PUBLIC_URL='http://192.168.1.12:8787'` 后启动，地址换为主机实际的局域网地址。若只有回环地址，邀请只适用于同一台电脑。
- **跨网**　将站点根路径与支持 WebSocket 升级的 `/room` 反向代理到同一服务，保留 Host，配置 HTTPS 和 WSS。将 `PUBLIC_URL` 设置为固定站点根地址。用浏览器从该站点开房，迁移已有房间时导入主持私密备份。服务监听端口由 `PORT` 设置。仅修改 `PUBLIC_URL` 不会让局域网服务自动对外可达。
- **连接条件**　默认 `ICE_SERVERS` 为空数组，适合本机和允许设备互访的局域网。外网可设置为 WebRTC 的 ICE 服务器 JSON 数组，如 `[{"urls":"stun:stun.example.org:3478"}]`，示例域名需换为自己的服务。直连受限的网络还需 TURN。配置会下发给连接的浏览器，避免使用长期私密凭据。公开部署前请在代理侧限制访问范围和连接频率。
- **存储边界**　信令服务只保留内存中的连接和房间路由，不保存战役。主持端将房间、成员和战役写入同一 IndexedDB 事务，成功后才推送。玩家身份与个人车卡关联保存在当前来源的 localStorage，公开桌面缓存位于独立的 `dlht-room-views`。同一玩家在不同浏览器中需重新入座。
- **备份**　`DLH-1` 普通备份不含房间凭据。`DLH-ROOM-1` 包含战役、卡库、房间密钥与成员凭据，仅供主持人迁移。两者均从齿轮 →「导入备份」恢复。导入旧私密备份会恢复备份时的成员权限。

## 验证与截图

工具依赖独立放在 [tools](../tools/)。使用支持测试文件通配符的 Node.js 22 或更高版本。默认使用 Windows 常规安装位置的 Edge，也可设置 `BROWSER_EXE` 指向可用的 Chromium 内核浏览器，或安装 Playwright Chromium。

```sh
npm --prefix tools ci
npm --prefix tools test
npm --prefix tools run preview
```

测试使用独立的临时浏览器环境。截图写到 `preview/screenshots/`，选定后再更新 [docs/images](images/)。手机传感器测试使用模拟数据。

| 单独检查 | `tools/` 下的脚本 |
| --- | --- |
| 战役、站位、状态、恩惠、交互和手机 | `check_desk.cjs`、`check_range.cjs`、`check_conditions.cjs`、`check_boons.cjs`、`check_ui.cjs`、`check_mobile.cjs` |
| 骰面、加值、改判、重掷、确认与刷新恢复 | `check_dice.cjs`，车卡消耗和联机结算另见 `check_links.cjs`、`check_room.cjs` |
| 临时回环服务、WebRTC、角色归属、离线恢复、车卡同步和私密备份 | `check_room.cjs`，设置 `ROOM_FILE=1` 可验证文件入口，此时需本机 8787 空闲 |
| 主持人双主题、JSON 往返、出场副本和阵容 | `check_host.cjs` |
| 环境卡模板、照片取景、特性、旧版迁移和窄屏布局 | `check_environment.cjs` |
| 工坊、卡库和两套卡包 | `check_workshop.cjs`、`check_library.cjs`、`check_domains.cjs`、`check_guns.cjs` |
| 车卡器、图标、装备与同步 | `check_sheet.cjs`、`check_sheet_icons.cjs`、`check_equipment.cjs`、`check_links.cjs` |
| 跨界面配色和导出一致性 | `check_patrons.cjs` |

单组运行可用 `node tools/check_desk.cjs`。安装了车卡器依赖后，`python tools/bridge.py` 可单独检查存档通信组件。

## 调试与数据

- `index.html#host` 直接打开主持人。桌面状态里的 `hostCards` 保存编号和卡片，`environments` 保存出场环境。敌人身上的 `adversary` 是出场副本。空卡库由 `HostCards.blank` 生成编辑草稿，保存后才入库。单卡导出只写卡片自身的 JSON。
- 环境照片及取景保存在 `imageSettings.src` 和 `imageSettings.transform`。原有宽高在上传或重新取景时改为 350 × 350。平移量按方形取景框的百分比保存，以便各尺寸复用。旧环境卡在打开编辑副本时转换，原卡保留到保存时。
- `index.html?mode=dlh` 直接打开工坊。`?card=1` 单独渲染当前卡，领域卡可加 `&paras=N` 重复正文测试长文排版。
- 桌面使用 IndexedDB 的 `deadlock-heart`，卡库使用 localStorage 的 `dlcard.store.v2` 并兼容 `dlcard.state.v1`。同浏览器、同来源的桌面可跨标签页同步。文件模式下的隔离规则由浏览器决定。
- 倾斜功能使用[设备方向事件](https://www.w3.org/TR/orientation-event/)和[屏幕方向角度](https://www.w3.org/TR/screen-orientation/)。读数只用于当前页面渲染。

[素材目录与来源](../art/README.md)　·　[项目首页](../README.md)
