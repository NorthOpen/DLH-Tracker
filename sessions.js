/* ==========================================================================
   不眠之桌 · 团位数据
   --------------------------------------------------------------------------
   这个文件就是「公告板上的启事」。改这里的文字，刷新页面即可。
   不想写代码？页面底部「张贴启事」里填表也能加团（存在浏览器本地）。

   字段说明：
   id       唯一标识（改过一次就不要再改，否则本地报名记录会对不上）
   title    团名
   system   系统 / 规则（决定筛选线路）
   module   模组或剧本名，可留空
   dm       主持（KP / DM）的称呼
   accent   线路色：blue 调查 / green 惊悚 / yellow 都市奇幻
   status   open 招募中 | soon 即将开团 | full 已满员 | closed 已结团
   seats    总席位（含主持可不含，自己定）
   taken    已上车人数
   time     开团时间（纯文本，随便写）
   duration 预计时长
   place    线上 / 线下地点
   tone     风味一句话
   tags     标签数组
   pitch    背景叙述，三四句话把钩子说清楚
   contact  联系方式
   cover    封面图（assets/covers/ 里的名字，或任何图片路径）
   featured 设为 true 的那一张会出现在「本周推荐」大横幅
   ========================================================================== */

window.BOARD = {
  issue: "07",
  updated: "2026.10.23",
  sessions: [
    {
      id: "s01",
      title: "雾中来信",
      system: "COC 7E",
      module: "《雾中来信》(自制)",
      dm: "老柯",
      accent: "blue",
      status: "open",
      seats: 5,
      taken: 3,
      time: "10/25 周六 20:00",
      duration: "约 4 小时",
      place: "线上 · Discord + Owlbear",
      tone: "1920s 伦敦 · 调查 / 都市怪谈",
      tags: ["新手友好", "语音团", "调查向"],
      pitch:
        "一封寄给三十年前死者的信，被塞进了你今晚的邮筒。信封上是你的笔迹，邮戳却是明天。伦敦的雾比往常厚，信里只有一句话：别去码头。",
      contact: "QQ 8724 0061",
      cover: "assets/covers/07-seaport.jpg",
      featured: true,
    },
    {
      id: "s02",
      title: "第七幕",
      system: "COC 7E",
      module: "《第七幕》",
      dm: "阿岚",
      accent: "green",
      status: "full",
      seats: 5,
      taken: 5,
      time: "10/26 周日 19:30",
      duration: "约 5 小时",
      place: "线下 · 城西「旧剧场」咖啡二楼",
      tone: "现代 · 惊悚 / 密室",
      tags: ["硬核", "中长团", "恐怖"],
      pitch:
        "剧院今晚重演二十年前停演的那出戏。剧本作者死在首演夜，而今晚的演员名单上，第七个名字是你。",
      contact: "微信 nightbus_dm",
      cover: "assets/covers/04-theater.jpg",
    },
    {
      id: "s03",
      title: "金库街午夜拍卖",
      system: "D&D 5E",
      module: "《金库街午夜拍卖》",
      dm: "白鸦",
      accent: "yellow",
      status: "open",
      seats: 5,
      taken: 4,
      time: "11/01 周六 19:00",
      duration: "一次跑完 · 约 4 小时",
      place: "线上 · Roll20 + 语音",
      tone: "都市奇幻 · 劫案 / 社交",
      tags: ["一次团", "高自由度", "5 级"],
      pitch:
        "拍卖行只收一种货币：记忆。你们要在午夜钟声前混进会场，把一件不该存在的拍品换出来——顺便别忘了，是谁把你送进去的。",
      contact: "QQ 4510 2277",
      cover: "assets/covers/05-bank.jpg",
    },
    {
      id: "s04",
      title: "雨夜末班车",
      system: "自研 PbtA",
      module: "《雨夜末班车》",
      dm: "冬眠",
      accent: "blue",
      status: "soon",
      seats: 4,
      taken: 1,
      time: "11/02 周日 21:00",
      duration: "3 小时一轮 · 共 2 轮",
      place: "线上 · Discord",
      tone: "近未来 · 公路 / 生存",
      tags: ["新手友好", "合作叙事", "骰池"],
      pitch:
        "末班车每晚只开一趟。乘客都记得自己要去哪，却没人记得自己从哪来。你是司机，也是车上唯一还清醒的人。",
      contact: "Discord dongmian#4412",
      cover: "assets/covers/02-broadway.jpg",
    },
    {
      id: "s05",
      title: "地下三层",
      system: "COC 7E",
      module: "《地下三层》",
      dm: "老柯",
      accent: "green",
      status: "closed",
      seats: 6,
      taken: 6,
      time: "10/18 · 已结团",
      duration: "两回目",
      place: "线下 · 旧防空洞",
      tone: "1990s · 城市探险",
      tags: ["已归档", "长团"],
      pitch:
        "已收官。六名调查员没能回到地面，只有一盘录音带被送了回来，里面录着你们的呼吸声。",
      contact: "QQ 8724 0061",
      cover: "assets/covers/06-slums.jpg",
    },
    {
      id: "s06",
      title: "中央公园的第九尊石像",
      system: "D&D 5E",
      module: "《石像没有影子》",
      dm: "白鸦",
      accent: "yellow",
      status: "open",
      seats: 6,
      taken: 1,
      time: "11/08 周六 14:00",
      duration: "约 5 小时",
      place: "线上 · Roll20",
      tone: "都市奇幻 · 探索 / 解谜",
      tags: ["新手友好", "解谜", "3 级"],
      pitch:
        "公园里有九尊石像，导游只会介绍八尊。第九尊每天换一个姿势，直到今天，它开始对着长椅上的你笑。",
      contact: "QQ 4510 2277",
      cover: "assets/covers/08-park.jpg",
    },
  ],
};
