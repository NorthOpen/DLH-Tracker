# 桌面素材

## 车卡器

[sheet](sheet/) 保存从本机 Valve《Deadlock》游戏包中选取的纸纹、边框、属性图标、守护神面具和阵营徽记，以及项目已有的两张 Old Gods New Blood 场景图。原始路径见 [sources.csv](sheet/sources.csv)。构建时把小图嵌入车卡器的离线样式，两张场景图复制到车卡器的 `out/` 目录。运行时无需安装游戏。

压力使用双闪电 `condition_shock`，与希望的星形区分。原 `arcane.png` 仍保留。卡牌抽屉入口和空卡位使用 `menu_heroes_cards`，聚焦与库存分别使用眼睛和宝箱，图钉标出可钉住的卡名，镶嵌使用 `item_imbue`。存档操作沿用游戏的羽毛笔、双页、删除和勾选图形。新增 SVG 直接读取本机 VPK 中 `.vsvg_c` 的 DATA 段，保留原路径和画布，界面用 CSS 遮罩着色。游戏原件保持不变，素材权利归 Valve 所有。

## 角色框

[frames](frames/) 里的 8 款 SVG 按桌面站位从左到右循环，玩家和敌方连续计数。右半排只镜像外框，立绘保持原方向。修改后运行 `python tools/build.py` 更新离线页面。[查看八人预览](../preview/frames.png)

## 纽约背景

当前使用项目根目录中的 [background.jpg](../background.jpg)，由项目方提供。构建时嵌入原图，前端用 CSS 按热度叠色。替换照片后，运行 `python tools/build.py` 更新离线页面。

### 备用馆藏照片（不打包）

[new-york-1931.jpg](new-york-1931.jpg) 是 Irving Underhill 于 1931 年拍摄的《New York Skyline from Brooklyn》。照片来自美国国会图书馆版画与照片部，馆藏号 LC-USZ62-125520，数字编号 cph.3c25520。

[馆藏记录及权利说明](https://www.loc.gov/item/00650351/)注明未发现已知出版限制，2014 年 9 月未查到美国版权续展记录。项目保留[馆藏 JPEG](https://tile.loc.gov/storage-services/service/pnp/cph/3c20000/3c25000/3c25500/3c25520v.jpg) 原文件，用 CSS 处理边缘、取景与明暗。

## 图标

[relations.json](relations.json) 包含 [Bootstrap Icons 1.13.1](https://icons.getbootstrap.com/) 的 44 枚关系图标及一枚人物图标。项目保留原 SVG 的 16 × 16 坐标和图形路径，另加中文分组与标题。人物占位符由 person-fill 叠加斜杠组成。许可详见 [MIT 原文](bootstrap-icons-LICENSE.txt)，构建时一同写入离线 HTML。

[DLH-8.png](DLH-8.png) 和 [DLHword-8.png](DLHword-8.png) 供战役桌面与卡牌工坊共用。默认卡背为 [cardback.png](cardback.png)。
