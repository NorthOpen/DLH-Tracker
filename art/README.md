[异锁之心](../README.md)　/　素材

# 素材目录

[圆形徽记](DLH-8.png)、[英文标志](DLHword-8.png)和[默认卡背](cardback.png)供多个界面共用。其余素材按使用位置归档。更新后按[构建说明](../docs/development.md)刷新对应成品。

| 目录 | 内容 | 来源与维护 |
| --- | --- | --- |
| [desk](desk/) | 纽约背景、人物框、关系图标 | [关系图标数据](desk/relations.json) · [MIT 许可](desk/bootstrap-icons-LICENSE.txt) |
| [cards](cards/) | 卡面底纹、页眉、属性图标、旧版枪械插画 | [Deadlock Wiki](https://deadlock.wiki/) 与 Valve Panorama |
| [icons](icons/) | 武器、灵识、生命三组预设图标 | [173 枚图标清单](icons/manifest.json) |
| [armory](armory/) | 枪械实拍与面板底图 | [验收记录](armory/README.md) · [照片署名与许可](armory/credits.json) · [补图清单](armory/reshoot.md) |
| [workshop](workshop/) | 工坊控件、纹理与撕边纸条 | [Panorama 原始路径](workshop/sources.csv) |
| [sheet](sheet/) | 车卡器纸纹、属性图标、阵营徽记与场景 | [原始路径与分包](sheet/sources.csv) |
| [fonts](fonts/) | 页面内嵌的 WOFF2 与中文字体原件 | [TTF 原件](fonts/source/) |

## 战役桌面

[纽约背景](desk/background.jpg)由项目方提供。离线版内嵌原图，网页版使用 [2048 像素宽的 WebP](desk/background-web.webp)，热度色调由 CSS 叠加。更换原图后运行 `npm --prefix cloudflare run background` 更新网页资源。[八款人物框](desk/frames/)按站位从左到右循环，玩家和敌方连续计数。右半排只镜像外框，立绘保持原方向。[查看八人预览](../docs/images/battle-eight.png)

[Bootstrap Icons 1.13.1](https://icons.getbootstrap.com/) 提供 44 枚关系图标和一枚人物图标。原 SVG 的 16 × 16 坐标与路径保留，另加中文分组与标题。人物占位符由 person-fill 叠加斜杠组成。许可原文随页面内嵌。加上桌面的 11 枚纹章，共 55 枚可选关系图标。

## 卡面与工坊

- `cards/` 中的 PNG、JPEG 和 WebP 按文件名打包，文件名也用于存档引用。请把候选图放在本地工作区。活力页眉 [header_vitality.webp](cards/header_vitality.webp) 在打包时裁去透明尾部并调整 alpha，原图保留。
- 装备图标来自 Wiki 的 Weapon Items、Spirit Items 和 Vitality Items 三类，原始尺寸为 200 × 200。需要更新时运行 `python tools/fetch_icons.py`，核对清单后再构建。加 `--raw` 可保留原始 PNG 到 `preview/icons_src/`。
- `gun_*.webp` 对应 Panorama 的 `heroes/guns/*_gun_psd`，保留用于兼容旧卡。面板底图 [weapon_panel_bg.png](armory/weapon_panel_bg.png) 来自 `shop/catalog`。实拍图按数字编号关联各自的作者与许可。
- 工坊首页直接绘制[官方卡包](../src/dlh-cards.json)里的三张传奇卡。飞牌背景、撕边纸条和控件使用本机游戏包的 Panorama 资源。旧版[眼纹牌背插画](../src/workshop-print.svg)作为设计原稿保留，当前离线包不加载它。

## 车卡器与字体

场景来自 Old Gods New Blood。构建时两张场景图复制到车卡器的 `out/`，其余界面小图随样式内嵌。守护神徽记 [team1_hud.png](sheet/team1_hud.png) 和 [team2_hud.png](sheet/team2_hud.png) 也用于桌面切换配色。压力使用双闪电，聚焦与库存分别使用眼睛和宝箱。SVG 保留原画布，界面用 CSS 遮罩着色。

英文和数字使用 Oracle、Valve Occult 与 Pulp，中文使用 SGH 与 SGHr。需要检查字形覆盖时运行 `python tools/inspect_fonts.py`。更换中文原件后用 `python tools/make_fonts.py` 生成 WOFF2。这两项维护操作需要 fontTools 与 Brotli。

Deadlock 游戏素材权利归 Valve 所有。枪械照片的作者、许可与修改说明见[署名清单](armory/credits.json)。
