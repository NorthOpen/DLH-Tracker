# 异锁之心 · Deadlock Heart

[战役桌面](docs/play.md)　·　[主持人](docs/play.md#主持人)　·　[卡牌工坊](docs/workshop.md)　·　[构建与分发](docs/development.md)　·　[素材与署名](art/README.md)

**双击根目录的 `index.html` 即可离线开团。** 第一次打开会载入四人示例桌面。已有存档时，直接继续上次战役。

**[多人联机](docs/play.md#联机房间)**　[Cloudflare Pages 部署后](docs/cloudflare.md)，从桌面左上角「联机房间」开团或粘贴邀请。玩家也可扫码入座，带自己的车卡。主持离线期间只读，重开原战役自动续团。局域网版先启动 [联机服务.cmd](联机服务.cmd)。

![异锁之心战役桌面，关系轴与倒计时分列两侧，底部为全队共享的恩惠卡](docs/images/desktop.png)

| [卡牌工坊](docs/workshop.md) | [角色与车卡器](docs/play.md#让角色上桌) |
| :--- | :--- |
| [![卡牌工坊的三张传奇领域卡](docs/images/workshop.png)](docs/workshop.md) | [![源母配色的角色档案](docs/images/characters-archmother.png)](docs/play.md#让角色上桌) |
| 点右上角叠牌图标，浏览 44 张官方卡，制作领域卡和枪械卡。 | 点叠牌旁的人物档案图标创建角色，在「主持人」里导入或绑定存档。 |

[手机桌面](docs/images/mobile.png)　·　[手机工坊](docs/images/workshop-mobile.png)　·　[手机车卡器](docs/images/characters-mobile.png)　·　[八人对阵](docs/images/battle-eight.png)　·　[战役规则](https://banque.ltd/projects/deadlockheart/#战役机制)

## 主持人

点「主持人」进入全屏编辑页。选择敌人卡或环境卡，新建或导入 JSON，保存到自己的卡库。在「外观」里给环境卡上传照片，拖动调整取景。开战时把敌人和环境加入阵容，点「应用更改」上桌。

[敌人卡](docs/images/host.png)　·　[环境卡](docs/images/host-environment.png)　·　[出场阵容](docs/images/host-lineup.png)　·　[手机卡面](docs/images/host-mobile.png)

## 开团与存档

- **开新团**　点齿轮 →「新建战役」。想重新试用示例牌时选「载入示例桌面」。两项操作都会在确认后替换桌面，个人卡库会保留。
- **带走存档**　移动文件或换浏览器前，先在原地址点齿轮 →「备份桌面与卡库」。完整角色请在车卡器里单独导出 JSON。[恢复与迁移](docs/play.md#备份与迁移)
- **分享工具**　单发 `index.html` 即可使用桌面与工坊。需要车卡器时，一并保留 `DeadLockHeart-CharacterSheet/out/` 的完整目录和相对路径。[分发清单](docs/development.md#分发哪些文件)

## 项目文件

| 位置 | 用途 |
| --- | --- |
| [index.html](index.html) · [DL卡片制作器.html](DL卡片制作器.html) | 离线入口与旧书签跳转页 |
| [src/](src/) | 桌面、工坊、官方卡包和车卡器接入代码 |
| [art/](art/README.md) | 背景、字体、卡面、图标和素材出处 |
| [DeadLockHeart-CharacterSheet/](DeadLockHeart-CharacterSheet/) | 车卡器源码及离线成品 |
| [tools/](tools/) | 构建、回归测试和截图工具 |
| [docs/](docs/) | 操作指南、开发说明和界面预览 |
