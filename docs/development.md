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

只分发所需文件，避免公开本地工作稿、依赖、浏览器备份和角色 JSON。迁移存档见[备份与迁移](play.md#备份与迁移)。

## 修改入口

| 工作内容 | 源文件 | 构建 |
| --- | --- | --- |
| 桌面、关系轴与倒计时 | [desk.js](../src/desk.js)、[desk.css](../src/desk.css)、[campaign.css](../src/campaign.css)、[symbols.js](../src/symbols.js) | 桌面 |
| 主持人卡库、模板和出场阵容 | [host-cards.js](../src/host-cards.js)、[host-environment.js](../src/host-environment.js)、[host.js](../src/host.js)、[host.css](../src/host.css)、[roster.js](../src/roster.js)、[roster.css](../src/roster.css) | 桌面 |
| 战役存储、车卡同步、手牌与倾斜 | [table.js](../src/table.js)、[links.js](../src/links.js)、[boon.js](../src/boon.js)、[tilt.js](../src/tilt.js) | 桌面 |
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

脚本按依赖顺序装入模板、脚本、样式、字体和图片。写完临时文件才替换根目录的 `index.html`。需要维护旧装备卡时，保留 `app.js` 中的兼容渲染器和原图标键，旧存档仍可能引用它们。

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
| 战役、恩惠、交互和手机 | `check_desk.cjs`、`check_boons.cjs`、`check_ui.cjs`、`check_mobile.cjs` |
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
