import bcrypt from "bcryptjs";
import {
  announcements,
  auditLogs,
  balanceTransactions,
  campusVerifications,
  categories,
  closeDb,
  conversations,
  favorites,
  getDb,
  getPool,
  listingImages,
  listings,
  loadRootEnv,
  meetupOrders,
  messages,
  notifications,
  postComments,
  postFavorites,
  postImages,
  postLikes,
  posts,
  recentViews,
  reports,
  reviews,
  sensitiveWords,
  sessions,
  userFollows,
  users,
  verificationCodes,
} from "./index";
import {
  catalogCategories,
  catalogHistoricalListings,
  catalogHistoricalOrders,
  catalogListings,
  catalogSellers,
} from "./catalog-data";

const DAY = 24 * 60 * 60 * 1000;

// 旧 30 条演示商品映射到多级分类的叶子分类
const legacyCategoryMap: Record<string, number> = {
  l_01: 12, l_02: 14, l_03: 15, l_04: 16, l_05: 15, l_06: 17,
  l_07: 22, l_08: 25, l_09: 21, l_10: 23,
  l_11: 31, l_12: 31, l_13: 33, l_14: 31, l_15: 32,
  l_16: 43, l_17: 42, l_18: 41, l_19: 44,
  l_20: 53, l_21: 53, l_22: 54,
  l_23: 61, l_24: 45, l_25: 65,
  l_26: 65, l_27: 12, l_28: 23, l_29: 15, l_30: 35,
};
const HOUR = 60 * 60 * 1000;

function daysAgo(days: number, hourOffset = 0) {
  return new Date(Date.now() - days * DAY - hourOffset * HOUR);
}
function hoursFromNow(hours: number) {
  return new Date(Date.now() + hours * HOUR);
}

type SeedListing = {
  id: string;
  sellerId: string;
  categoryId: number;
  title: string;
  description: string;
  price: number;
  original?: number;
  condition: "new" | "like_new" | "good" | "fair";
  area: string;
  spot: string;
  image: string;
  status: "active" | "reserved" | "sold" | "draft";
  days: number;
  /** 同一天内的发布时间偏移（小时），用于把实物图片商品排在“新鲜上架”前列 */
  hours?: number;
  views: number;
  favorites: number;
  negotiable?: boolean;
};

const listingsData: SeedListing[] = [
  {
    id: "l_01", sellerId: "u_chen", categoryId: 1, title: "iPad Air 5 64G 蓝色 带原装笔",
    description: "自用一年多，平时主要记笔记和看课件，屏幕无划痕，边框一直套壳没有磕碰。电池健康度 92%，配原装一代 Apple Pencil 和磁吸保护壳。毕业换 Pro，出给需要的同学，东校区图书馆可当面验机。",
    price: 1999, original: 4399, condition: "like_new", area: "东校区", spot: "图书馆一楼大厅", image: "real/ipad-air-5.webp", status: "active", days: 0, hours: 1, views: 412, favorites: 38,
  },
  {
    id: "l_02", sellerId: "u_chen", categoryId: 1, title: "Sony WH-1000XM4 头戴降噪耳机",
    description: "通勤和图书馆神器，降噪功能完好，耳罩无脱皮。去年换过官方耳罩，附原装收纳盒和充电线。轻微使用痕迹，介意成色慎拍，西校区可当面试听。",
    price: 899, original: 2299, condition: "good", area: "西校区", spot: "西区快递驿站", image: "real/sony-wh1000xm4.webp", status: "active", days: 0, hours: 2, views: 305, favorites: 29,
  },
  {
    id: "l_03", sellerId: "u_seller", categoryId: 1, title: "Keychron K3 矮轴机械键盘",
    description: "茶轴，支持蓝牙和有线双模，Mac 和 Windows 都能用。键帽无打油，附原装数据线和说明书。换了 75 配列所以出掉，可以来东区试手感。",
    price: 260, original: 499, condition: "like_new", area: "东校区", spot: "学生活动中心", image: "real/keychron-k3.webp", status: "active", days: 0, hours: 3, views: 183, favorites: 18,
  },
  {
    id: "l_04", sellerId: "u_tang", categoryId: 1, title: "富士 Instax Mini 11 拍立得",
    description: "奶白色机身，毕业拍照用了两次就闲置了。快门和闪光灯正常，送半盒相纸和透明保护壳。北校区或南门咖啡店面交。",
    price: 320, original: 599, condition: "good", area: "北校区", spot: "南门咖啡店", image: "real/instax-mini-11.webp", status: "active", days: 0, hours: 4, views: 210, favorites: 16,
  },
  {
    id: "l_05", sellerId: "u_chen", categoryId: 1, title: "Dell 27 寸 2K 显示器 U2723QE",
    description: "接笔记本做设计用的，色彩很准，无坏点无漏光。带 Type-C 一线连和原装支架，因搬宿舍换小屏所以出。体积较大，希望西校区自提，可当场通电验屏。",
    price: 1680, original: 3699, condition: "good", area: "西校区", spot: "西区快递驿站", image: "real/dell-u2723qe.webp", status: "active", days: 0, hours: 5, views: 336, favorites: 32,
  },
  {
    id: "l_06", sellerId: "u_seller", categoryId: 1, title: "Anker 20000mAh 快充充电宝",
    description: "双口快充，出门旅行用过几次，容量没有虚标，外壳有轻微摩擦痕迹。适合期末周泡图书馆，东区食堂门口面交。",
    price: 95, original: 199, condition: "good", area: "东校区", spot: "东区食堂门口", image: "real/anker-power-bank.webp", status: "active", days: 1, views: 66, favorites: 4,
  },
  {
    id: "l_07", sellerId: "u_seller", categoryId: 2, title: "高等数学同济第七版 上下册",
    description: "大一用过的教材，里面有少量铅笔笔记和重点标注，不影响阅读。送配套习题全解，适合准备补考或考研打基础的同学。",
    price: 28, original: 89, condition: "good", area: "东校区", spot: "图书馆一楼大厅", image: "real/math-books.webp", status: "active", days: 0, hours: 6, views: 328, favorites: 21,
  },
  {
    id: "l_08", sellerId: "u_tang", categoryId: 2, title: "英文原版设计心理学套装",
    description: "《The Design of Everyday Things》和《Thinking, Fast and Slow》两本英文原版，纸张很新，只翻过前几章。设计专业作品集阅读推荐，两本一起出不拆。",
    price: 75, original: 160, condition: "like_new", area: "北校区", spot: "学生活动中心", image: "real/design-psychology-books.webp", status: "active", days: 4, views: 88, favorites: 7,
  },
  {
    id: "l_09", sellerId: "u_seller", categoryId: 2, title: "考研英语真题 2010-2025 黄皮书",
    description: "今年考研上岸，整套真题和解析都在，只做了阅读部分并订正过，后面作文和翻译基本空白。附自己整理的作文模板手写笔记。",
    price: 35, original: 129, condition: "good", area: "东校区", spot: "东区食堂门口", image: "real/kaoyan-english.webp", status: "active", days: 7, views: 201, favorites: 23,
  },
  {
    id: "l_10", sellerId: "u_chen", categoryId: 2, title: "数据结构与算法分析 C语言版",
    description: "计算机专业课参考书，书角有轻微磨损，内页干净。适合准备期末和机试的同学，西区驿站面交，可顺路带到东区。",
    price: 22, original: 59, condition: "good", area: "西校区", spot: "西区快递驿站", image: "real/data-structures-c.webp", status: "active", days: 11, views: 97, favorites: 5,
  },
  {
    id: "l_11", sellerId: "u_seller", categoryId: 3, title: "小米米家护眼台灯 Pro",
    description: "宿舍书桌必备，无频闪，亮度色温都可以调，带原装电源。用了半年，外观干净，功能正常，东区图书馆面交。",
    price: 119, original: 229, condition: "like_new", area: "东校区", spot: "图书馆一楼大厅", image: "real/desk-lamp.webp", status: "active", days: 0, hours: 7, views: 172, favorites: 15,
  },
  {
    id: "l_12", sellerId: "u_seller", categoryId: 3, title: "美的 118L 宿舍小冰箱",
    description: "双门小冰箱，冷藏冷冻分区，嗓音很小，宿舍用了一年。毕业搬家出掉，西区需自提，可帮忙一起搬到楼下。",
    price: 380, original: 799, condition: "good", area: "西校区", spot: "西区快递驿站", image: "real/dorm-fridge.webp", status: "active", days: 6, views: 167, favorites: 10,
  },
  {
    id: "l_13", sellerId: "u_tang", categoryId: 3, title: "小熊多功能电煮锅",
    description: "1.2L 容量，可煮面涮火锅，宿舍限电内能用。只用了三四次，不粘涂层完好，附说明书和木铲。北区宿舍楼下自提。",
    price: 65, original: 129, condition: "like_new", area: "北校区", spot: "北区宿舍楼下", image: "real/electric-cooker.webp", status: "active", days: 1, views: 59, favorites: 6,
  },
  {
    id: "l_14", sellerId: "u_tang", categoryId: 3, title: "MUJI 香薰机 带两瓶精油",
    description: "小号香薰机，雾量正常，带甜橙和雪松两瓶精油，余量都在一半以上。晚上开着睡觉很舒服，南门咖啡店面交。",
    price: 110, original: 299, condition: "good", area: "东校区", spot: "南门咖啡店", image: "real/muji-diffuser.webp", status: "active", days: 4, views: 104, favorites: 9,
  },
  {
    id: "l_15", sellerId: "u_seller", categoryId: 3, title: "折叠收纳箱 三个装 米白色",
    description: "搬宿舍买的，三个同色，无破损，可以叠放。换了带轮子的收纳柜所以闲置，三个一起出，西区驿站自提。",
    price: 25, original: 69, condition: "good", area: "西校区", spot: "西区快递驿站", image: "real/storage-boxes.webp", status: "active", days: 3, views: 73, favorites: 3,
  },
  {
    id: "l_16", sellerId: "u_chen", categoryId: 4, title: "捷安特 Escape 3 通勤公路车",
    description: "M 码，适合 168-180cm。平时只在校园和周边骑行，刚做过保养换了刹车皮，车架无明显磕碰。送车锁和尾灯，体育馆入口当面看车。",
    price: 1280, original: 2698, condition: "good", area: "西校区", spot: "体育馆入口", image: "real/giant-escape.webp", status: "active", days: 0, hours: 8, views: 365, favorites: 34,
  },
  {
    id: "l_17", sellerId: "u_seller", categoryId: 4, title: "尤尼克斯羽毛球拍 双拍套装",
    description: "入门训练拍，两支带拍套，线拉的是 24 磅，打了几次体育课。握把换过新胶，东区体育馆门口面交。",
    price: 140, original: 299, condition: "good", area: "东校区", spot: "体育馆入口", image: "real/yonex-racket.webp", status: "active", days: 2, views: 91, favorites: 6,
  },
  {
    id: "l_18", sellerId: "u_tang", categoryId: 4, title: "Keep 加厚瑜伽垫 紫色",
    description: "买来在宿舍跟练了两次，8mm 加厚，附收纳绑带。清洁干净，无破损，北区学生活动中心面交。",
    price: 45, original: 99, condition: "like_new", area: "北校区", spot: "学生活动中心", image: "real/yoga-mat.webp", status: "active", days: 1, views: 48, favorites: 4,
  },
  {
    id: "l_19", sellerId: "u_tang", categoryId: 4, title: "牧高笛折叠露营椅",
    description: "米色椅子，承重稳，周末去草坪露营用过两次。折叠后不占地方，南门咖啡店或操场入口面交。",
    price: 68, original: 149, condition: "good", area: "东校区", spot: "南门咖啡店", image: "real/camping-chair.webp", status: "active", days: 8, views: 112, favorites: 8,
  },
  {
    id: "l_20", sellerId: "u_tang", categoryId: 5, title: "原创设计帆布托特包",
    description: "厚帆布材质，容量大能放下 14 寸电脑，印花是独立插画师作品，没有撞包烦恼。洗过一次，无污渍，南门咖啡店面交。",
    price: 58, original: 129, condition: "like_new", area: "北校区", spot: "南门咖啡店", image: "real/canvas-tote.webp", status: "active", days: 3, views: 134, favorites: 15,
  },
  {
    id: "l_21", sellerId: "u_tang", categoryId: 5, title: "MLB 复古棒球帽 米色",
    description: "专柜入，有购买记录，只戴过两次，帽型硬挺。头围可调节，米色很好搭衣服，东区食堂门口面交。",
    price: 79, original: 239, condition: "like_new", area: "东校区", spot: "东区食堂门口", image: "real/mlb-cap.webp", status: "active", days: 2, views: 82, favorites: 7,
  },
  {
    id: "l_22", sellerId: "u_tang", categoryId: 5, title: "祖玛珑蓝风铃香水 30ml 余量九成",
    description: "朋友送的礼物，不太适合我的风格，只喷过几次。清爽的花果香，适合春夏。有外盒，北区学生活动中心面交，可当场验。",
    price: 260, original: 610, condition: "good", area: "北校区", spot: "学生活动中心", image: "real/jo-malone-perfume.webp", status: "active", days: 4, views: 158, favorites: 12,
  },
  {
    id: "l_23", sellerId: "u_chen", categoryId: 6, title: "雅马哈 F310 民谣吉他 带琴包",
    description: "大一社团招新时买的，陪伴了两年，音色很稳，琴颈没有变形。送加厚琴包、变调夹和新弦一套。西区驿站当面试弹。",
    price: 520, original: 999, condition: "good", area: "西校区", spot: "西区快递驿站", image: "real/yamaha-guitar.webp", status: "active", days: 7, views: 246, favorites: 19,
  },
  {
    id: "l_24", sellerId: "u_chen", categoryId: 6, title: "沸点入门滑板 双翘板",
    description: "板面防滑，轮子顺滑，适合新手代步或练 ollie。板底有正常磨痕，轴承刚上过油，东区体育馆入口面交。",
    price: 180, original: 399, condition: "good", area: "东校区", spot: "体育馆入口", image: "real/skateboard.webp", status: "active", days: 4, views: 119, favorites: 7,
  },
  {
    id: "l_25", sellerId: "u_seller", categoryId: 6, title: "桌面琴叶榕 含陶盆",
    description: "养了一年的小盆栽，状态很好，抽了两片新叶。连盆一起出，带一小袋营养土，东区食堂门口面交。",
    price: 35, original: 79, condition: "good", area: "东校区", spot: "东区食堂门口", image: "real/fiddle-leaf-fig.webp", status: "active", days: 2, views: 64, favorites: 5,
  },
  {
    id: "l_26", sellerId: "u_seller", categoryId: 3, title: "西昊人体工学椅 M57 带脚托",
    description: "写论文期间买的，腰托和头枕都可以调，带脚托，久坐不累。毕业出掉，西区自提，可拆开搬运。",
    price: 299, original: 699, condition: "like_new", area: "西校区", spot: "西区快递驿站", image: "real/ergonomic-chair.webp", status: "reserved", days: 0, hours: 9, views: 218, favorites: 22,
  },
  {
    id: "l_27", sellerId: "u_chen", categoryId: 1, title: "Kindle Paperwhite 4 8G 黑色",
    description: "漫画和小说都能看，背光正常，屏幕无划痕，电池续航两周左右。送原装保护套，已恢复出厂设置。",
    price: 320, original: 998, condition: "good", area: "东校区", spot: "图书馆一楼大厅", image: "real/kindle-paperwhite.webp", status: "reserved", days: 0, hours: 10, views: 205, favorites: 17,
  },
  {
    id: "l_28", sellerId: "u_seller", categoryId: 2, title: "传播学概论 第二版",
    description: "新闻传播大类基础课教材，笔记做得很整齐，重点章节贴了索引贴。已售出，留作纪念。",
    price: 18, original: 45, condition: "like_new", area: "东校区", spot: "东区食堂门口", image: "real/communication-textbook.webp", status: "sold", days: 6, views: 75, favorites: 4,
  },
  {
    id: "l_29", sellerId: "u_seller", categoryId: 1, title: "罗技 MX Master 3S 静音鼠标",
    description: "用了一个月，滚轮手感很好，静音微动适合图书馆。箱说齐全，还在犹豫要不要留着备用，先存草稿。",
    price: 310, original: 699, condition: "like_new", area: "西校区", spot: "图书馆一楼大厅", image: "real/logitech-mouse.webp", status: "draft", days: 0, views: 0, favorites: 0,
  },
  {
    id: "l_30", sellerId: "u_seller", categoryId: 3, title: "宿舍遮光窗帘 米白色",
    description: "毕业清宿舍，遮光效果很好，适用常见的上铺床位。已经拆下洗过，先存草稿整理尺寸。",
    price: 32, original: 89, condition: "good", area: "东校区", spot: "东区食堂门口", image: "real/blackout-curtain.webp", status: "draft", days: 0, views: 0, favorites: 0,
  },
];

type SeedPostImage = { url: string; width: number; height: number };

type SeedPost = {
  id: string;
  authorId: string;
  title: string;
  content: string;
  category: "study" | "work" | "daily" | "social" | "market";
  area: string;
  listingId?: string;
  images: SeedPostImage[];
  days: number;
  hours: number;
  likes: number;
  favorites: number;
  views: number;
};

const communityImage = (name: string): SeedPostImage => {
  const dimensions: Record<string, [number, number]> = {
    "library-window": [1200, 1599],
    "library-study": [1080, 789],
    "cozy-library": [1067, 1600],
    "study-notes": [1200, 765],
    sketchbook: [800, 449],
    "office-desk": [1200, 801],
    presentation: [900, 600],
    "laptop-desk": [622, 350],
    canteen: [1080, 810],
    "canteen-2": [1080, 759],
    "campus-sunset": [800, 533],
    "dorm-desk": [640, 563],
    "dorm-desk-2": [711, 467],
    "night-run": [1200, 900],
    camera: [1067, 1600],
    "camera-2": [1152, 768],
  };
  const [width, height] = dimensions[name] ?? [1200, 900];
  return { url: `/demo/community/${name}.webp`, width, height };
};

const listingImage = (name: string): SeedPostImage => ({
  url: `/demo/real/${name}.webp`,
  width: 1200,
  height: 900,
});

const postsData: SeedPost[] = [
  {
    id: "p_01", authorId: "u_buyer", category: "study", area: "东校区", days: 0, hours: 1,
    title: "期末周图书馆生存指南｜三层靠窗位最舒服",
    content: "连着在图书馆泡了一周，整理了一份自己的自习攻略。\n\n三楼东侧靠窗那一排下午有阳光，插座几乎每个座位都有，而且离饮水机近。二楼借阅区更安静，但桌子偏小，适合只带电脑和一本笔记。\n\n我的习惯是早上八点半前到，先去三楼占位，中午去食堂吃完再回来。晚上七点后人会少一些，适合背书。祝大家期末都顺利，也欢迎补充其他好位置。",
    images: [communityImage("library-window"), communityImage("cozy-library")],
    likes: 68, favorites: 41, views: 520,
  },
  {
    id: "p_02", authorId: "u_chen", category: "market", area: "东校区", days: 0, hours: 2,
    title: "毕业出清｜iPad Air 5 带原装笔，记笔记很顺手",
    content: "自用一年多，主要用来上课记笔记和看课件，屏幕一直贴膜带壳，电池健康度 92%。\n\n配原装一代笔和磁吸保护壳，记笔记、画思维导图都很顺手。毕业换 Pro 所以出给有需要的同学，东校区图书馆可以当面验机，慢慢试笔和看屏幕都没问题。",
    listingId: "l_01",
    images: [listingImage("ipad-air-5")],
    likes: 54, favorites: 33, views: 610,
  },
  {
    id: "p_03", authorId: "u_buyer", category: "daily", area: "东校区", days: 0, hours: 3,
    title: "东区食堂二楼新窗口测评｜12 元吃得很满足",
    content: "二楼新开的小炒窗口终于去打卡了，点了番茄炒蛋、手撕鸡和一份饼，加起来 12 元，分量对女生来说刚刚好。\n\n番茄炒蛋是偏甜口的，手撕鸡有一点微辣，配米饭很下饭。中午十二点后排队会变长，建议十一点四十左右去。窗口阿姨给菜很实在，下次想试试他们家的汤。",
    images: [communityImage("canteen"), communityImage("canteen-2")],
    likes: 42, favorites: 12, views: 430,
  },
  {
    id: "p_04", authorId: "u_seller", category: "social", area: "西校区", days: 0, hours: 5,
    title: "找每周三晚上一起夜跑的搭子",
    content: "最近在准备体测，一个人跑总是坚持不下来，想找两三个同学每周三晚上八点一起去操场慢跑。\n\n配速大概六分半，跑三到五公里，完全不卷，边跑边聊也行。跑完可以一起拉伸，结束各回各宿舍。有意的同学评论区举个手，我拉个小群。",
    images: [communityImage("night-run")],
    likes: 31, favorites: 6, views: 280,
  },
  {
    id: "p_05", authorId: "u_tang", category: "work", area: "北校区", days: 0, hours: 7,
    title: "第一次小组汇报拿 A，这些细节真的很加分",
    content: "这学期两门课都做了小组汇报，第二次拿了 A，总结几个真正有用的细节。\n\n第一，PPT 每页只放一个观点，字少图清楚，老师远远也能看清。第二，开头三十秒直接把结论抛出来，不要花太久介绍背景。第三，分工要写清楚，答辩时每个人都准备一小段自己负责的部分。\n\n还有一个小提醒，提前去教室试投影比例，我们第一次就因为 16:9 和 4:3 来回调了很久。",
    images: [communityImage("presentation")],
    likes: 77, favorites: 52, views: 700,
  },
  {
    id: "p_06", authorId: "u_chen", category: "daily", area: "西校区", days: 0, hours: 9,
    title: "宿舍 1㎡ 桌面改造｜预算 200 元也能很整齐",
    content: "搬进新宿舍后花了一个周末整理桌面，总共花了不到 200 元。\n\n最值得的是桌面增高架和透明抽屉盒，把常用的笔、充电线和便签分层放好，桌面瞬间空出一半。台灯换成了暖光，晚上写东西眼睛没那么累。\n\n墙上贴了课程表和几张喜欢的明信片，抬头就能看到。收纳的核心其实就是把东西固定位置，用完顺手放回去。",
    images: [communityImage("dorm-desk"), communityImage("dorm-desk-2")],
    likes: 95, favorites: 73, views: 860,
  },
  {
    id: "p_07", authorId: "u_seller", category: "market", area: "东校区", days: 0, hours: 11,
    title: "换了 75 配列，出 Keychron K3 和护眼台灯",
    content: "最近换了 75 配列键盘，原来的 Keychron K3 矮轴茶轴就闲置了，蓝牙和有线都能用，键帽没有打油。\n\n台灯是米家护眼台灯 Pro，亮度色温可调，用了一个学期，功能都正常。两件可以一起带走，也可以单出，东区学生活动中心当面试用。",
    listingId: "l_03",
    images: [listingImage("keychron-k3"), listingImage("desk-lamp")],
    likes: 38, favorites: 17, views: 360,
  },
  {
    id: "p_08", authorId: "u_tang", category: "study", area: "北校区", days: 1, hours: 1,
    title: "设计系作品集排版灵感｜最近翻的几本速写本",
    content: "准备作品集的时候翻了很多速写本，发现真正耐看的排版都有一个共同点，留白足够，信息有主次。\n\n我自己的做法是先把手头的草图和过程稿全部摊开，按项目时间线分成几组，再决定每一页只讲一件事。过程稿不用刻意画得很完整，保留修改痕迹反而更有说服力。\n\n最近在整理电子版，有同样在做作品集的同学可以一起交流，也欢迎推荐好用的排版字体。",
    images: [communityImage("sketchbook")],
    likes: 64, favorites: 47, views: 520,
  },
  {
    id: "p_09", authorId: "u_tang", category: "work", area: "北校区", days: 1, hours: 3,
    title: "暑期实习面试复盘｜从简历到终面我做了什么",
    content: "上周刚结束暑期实习面试，趁记忆还新鲜记录一下整个流程。\n\n简历部分，我把项目经历改成了“背景、我做了什么、结果”三段式，能量化的地方都写了数字。一面主要问项目细节，一定要能讲清楚自己负责哪一部分，而不是只说团队做了什么。\n\n二面更看重沟通和对岗位的理解，我提前准备了三个反问，面试官明显更有兴趣继续聊。最后拿到口头 offer，等正式邮件中。",
    images: [communityImage("office-desk")],
    likes: 88, favorites: 61, views: 790,
  },
  {
    id: "p_10", authorId: "u_buyer", category: "social", area: "东校区", days: 1, hours: 6,
    title: "周末想约人一起逛展扫街，有摄影搭子吗",
    content: "最近在练街拍，一个人去展馆和周边老街总觉得少了点交流，想找同校喜欢摄影的同学周末一起逛展扫街。\n\n器材不限，手机也可以，互相分享构图和后期思路就好，不收费不推销。计划周六下午从南门集合，逛完可以顺路喝杯咖啡。\n\n评论区或者私信我都可以，人多的话我建个小群约时间。",
    images: [communityImage("camera"), communityImage("camera-2")],
    likes: 29, favorites: 4, views: 240,
  },
  {
    id: "p_11", authorId: "u_seller", category: "study", area: "东校区", days: 2, hours: 2,
    title: "考研英语阅读复盘方法｜亲测从错 8 个到错 2 个",
    content: "去年备考时阅读一直错很多，后来调整了复盘方式，正确率才慢慢稳定下来。\n\n我的方法是做完一篇后先不看解析，把错题按“定位错、理解错、选项陷阱”三类标记，再用不同颜色的笔在原文里标出每道题的定位句。第二天早上只重做错题，不重新做整篇。\n\n真题不用刷太快，近十年吃透比刷三遍模拟题更有用。备考资料整理好之后也挂到闲置了，祝大家都能上岸。",
    images: [communityImage("study-notes")],
    likes: 112, favorites: 89, views: 980,
  },
  {
    id: "p_12", authorId: "u_tang", category: "daily", area: "北校区", days: 2, hours: 5,
    title: "校园傍晚散步路线｜从操场走到湖边刚好半小时",
    content: "最近每天晚饭后都会走一圈，分享一条人少景好的散步路线。\n\n从北区操场东门出发，沿林荫道走到图书馆后面，再绕到湖边栈道，最后从学生活动中心回来，全程大概半小时。六点左右太阳刚好落到操场那边，天空会从橘色慢慢变成蓝紫色。\n\n路上有几个长椅很适合坐着发呆，推荐给最近压力大的同学，走一圈心情真的会好很多。",
    images: [communityImage("campus-sunset")],
    likes: 57, favorites: 20, views: 480,
  },
  {
    id: "p_13", authorId: "u_chen", category: "market", area: "西校区", days: 3, hours: 1,
    title: "桌面升级出清｜iPad 和 2K 显示器找新主人",
    content: "准备换一套轻便设备，把桌上闲置的 iPad Air 5 和 Dell 27 寸 2K 显示器一起出了。\n\niPad 带原装笔和保护壳，屏幕没有划痕；显示器色彩很准，带 Type-C 一线连和原装支架，西校区可以上门通电验屏。两件都在主页闲置里，有需要可以直接私信我。",
    listingId: "l_05",
    images: [listingImage("dell-u2723qe"), listingImage("ipad-air-5")],
    likes: 46, favorites: 24, views: 410,
  },
  {
    id: "p_14", authorId: "u_chen", category: "work", area: "西校区", days: 4, hours: 0,
    title: "工科生实习日常｜画图写报告到深夜的一天",
    content: "这周在实习单位第一次独立跟一个小节点，白天跟着师傅跑现场，晚上回来整理数据写报告。\n\n最大的感受是学校里学的软件操作只是基础，真正到项目上，怎么把问题讲清楚、图纸上的每个标注为什么这么改，才是更需要花时间学的。\n\n晚上在工位泡了杯咖啡，把今天的修改意见逐条记下来。虽然累，但看到自己的图被采用还是挺有成就感的。",
    images: [communityImage("laptop-desk")],
    likes: 66, favorites: 30, views: 540,
  },
  {
    id: "p_15", authorId: "u_buyer", category: "study", area: "东校区", days: 4, hours: 4,
    title: "一周写完课程论文的时间安排",
    content: "这学期三门课都要交课程论文，摸索出一套一周完成的时间安排。\n\n周一到周二先定题目和框架，只读综述和老师给的参考文献，不急着动笔。周三把大纲拆成小节，每天写两节，先写完再改。周五统一检查引用格式和图表编号，最后留半天通读一遍。\n\n最重要的经验是不要把查资料和写作混在一起，容易一天下来好像很忙但一个字没写。",
    images: [communityImage("library-study")],
    likes: 51, favorites: 38, views: 430,
  },
  {
    id: "p_16", authorId: "u_chen", category: "market", area: "西校区", days: 5, hours: 0,
    title: "社团招新季｜雅马哈吉他和滑板便宜出",
    content: "大一社团招新时买的雅马哈 F310，陪了我两年，音色很稳，琴颈没有变形，送加厚琴包、变调夹和新弦。\n\n滑板是沸点入门双翘板，轮子顺滑，适合新手代步和练 ollie，板底有正常磨痕。社团季想入坑的同学可以来西区当面试弹、试滑，两件一起带走还能小刀。",
    listingId: "l_23",
    images: [listingImage("yamaha-guitar"), listingImage("skateboard")],
    likes: 44, favorites: 19, views: 390,
  },
  {
    id: "p_17", authorId: "u_seller", category: "market", area: "东校区", days: 6, hours: 0,
    title: "上岸啦！考研英语真题和收纳箱一起出",
    content: "今年考研顺利上岸，把用过的一套黄皮书真题和自己整理的作文模板笔记整理出来了，只做了阅读部分并订正过。\n\n另外还有三个折叠收纳箱，搬宿舍买了没用上，米白色可以叠放。两样都在主页闲置里，东区食堂门口可以当面看。祝正在备考的学弟学妹也顺利上岸。",
    listingId: "l_09",
    images: [listingImage("kaoyan-english"), listingImage("storage-boxes")],
    likes: 33, favorites: 14, views: 320,
  },
];

type SeedComment = { id: string; postId: string; authorId: string; content: string; days: number; hours: number };

const postCommentsData: SeedComment[] = [
  { id: "cm_01", postId: "p_01", authorId: "u_chen", content: "三楼靠窗那排确实舒服，下午四点的光特别适合拍照。", days: 0, hours: 0.5 },
  { id: "cm_02", postId: "p_01", authorId: "u_tang", content: "补充一个，四楼北侧人更少，但是插座比较少。", days: 0, hours: 0.3 },
  { id: "cm_03", postId: "p_01", authorId: "u_seller", content: "收藏了，期末周就按这个路线去占座。", days: 0, hours: 0.2 },
  { id: "cm_04", postId: "p_02", authorId: "u_buyer", content: "请问可以带自己的电脑去试笔吗？", days: 0, hours: 1.2 },
  { id: "cm_05", postId: "p_02", authorId: "u_seller", content: "成色很好，原装笔也在，感觉挺值的。", days: 0, hours: 0.8 },
  { id: "cm_06", postId: "p_03", authorId: "u_tang", content: "手撕鸡微辣，不吃辣的记得提前说。", days: 0, hours: 2 },
  { id: "cm_07", postId: "p_03", authorId: "u_chen", content: "明天中午就去试试，十二元也太划算了。", days: 0, hours: 1.5 },
  { id: "cm_08", postId: "p_04", authorId: "u_buyer", content: "周三晚上可以，配速刚好跟得上，举手！", days: 0, hours: 4 },
  { id: "cm_09", postId: "p_04", authorId: "u_chen", content: "我也来，不过可能要晚十分钟到操场。", days: 0, hours: 3 },
  { id: "cm_10", postId: "p_05", authorId: "u_buyer", content: "提前试投影比例这点太真实了，我们上次也折腾了好久。", days: 0, hours: 5 },
  { id: "cm_11", postId: "p_05", authorId: "u_seller", content: "结论先行的汇报确实听起来更清楚。", days: 0, hours: 4.5 },
  { id: "cm_12", postId: "p_06", authorId: "u_tang", content: "透明抽屉盒链接可以分享一下吗，看着很能装。", days: 0, hours: 8 },
  { id: "cm_13", postId: "p_06", authorId: "u_buyer", content: "增高架真的值得，桌面立刻清爽很多。", days: 0, hours: 7.5 },
  { id: "cm_14", postId: "p_06", authorId: "u_seller", content: "预算 200 能做成这样太厉害了。", days: 0, hours: 7 },
  { id: "cm_15", postId: "p_07", authorId: "u_buyer", content: "K3 茶轴手感怎么样，图书馆用会吵吗？", days: 0, hours: 10 },
  { id: "cm_16", postId: "p_08", authorId: "u_chen", content: "留白真的重要，我的作品集就是塞太满了。", days: 1, hours: 0.5 },
  { id: "cm_17", postId: "p_09", authorId: "u_seller", content: "很实用，下周面试就用这个三段式改简历。", days: 1, hours: 2 },
  { id: "cm_18", postId: "p_09", authorId: "u_buyer", content: "想问一下反问环节一般问哪三个问题？", days: 1, hours: 1.5 },
  { id: "cm_19", postId: "p_10", authorId: "u_tang", content: "摄影搭子加一，周六下午有空。", days: 1, hours: 5 },
  { id: "cm_20", postId: "p_10", authorId: "u_chen", content: "手机党可以参加吗，主要想学学构图。", days: 1, hours: 4.5 },
  { id: "cm_21", postId: "p_11", authorId: "u_buyer", content: "错题分类这个方法很好，之前一直只是抄解析。", days: 2, hours: 1 },
  { id: "cm_22", postId: "p_11", authorId: "u_tang", content: "请问黄皮书还在出吗，想收一套。", days: 2, hours: 0.5 },
  { id: "cm_23", postId: "p_12", authorId: "u_chen", content: "湖边那段路晚上风很舒服，推荐。", days: 2, hours: 4 },
  { id: "cm_24", postId: "p_13", authorId: "u_seller", content: "显示器接 MacBook 一根线就能用吗？", days: 2, hours: 6 },
  { id: "cm_25", postId: "p_14", authorId: "u_tang", content: "现场跑一跑真的比只在电脑前画图收获大。", days: 3, hours: 12 },
  { id: "cm_26", postId: "p_15", authorId: "u_seller", content: "把查资料和写作分开，这条太有用了。", days: 4, hours: 1 },
  { id: "cm_27", postId: "p_16", authorId: "u_buyer", content: "吉他还在吗？想周末去西区看看琴颈。", days: 4, hours: 20 },
];

const postLikesData = [
  { postId: "p_02", userId: "u_buyer" },
  { postId: "p_05", userId: "u_buyer" },
  { postId: "p_06", userId: "u_buyer" },
  { postId: "p_09", userId: "u_buyer" },
  { postId: "p_11", userId: "u_buyer" },
  { postId: "p_12", userId: "u_buyer" },
  { postId: "p_05", userId: "u_seller" },
  { postId: "p_06", userId: "u_tang" },
  { postId: "p_09", userId: "u_tang" },
  { postId: "p_01", userId: "u_chen" },
  { postId: "p_11", userId: "u_chen" },
  { postId: "p_08", userId: "u_buyer" },
];

const postFavoritesData = [
  { postId: "p_02", userId: "u_buyer" },
  { postId: "p_05", userId: "u_buyer" },
  { postId: "p_06", userId: "u_buyer" },
  { postId: "p_08", userId: "u_buyer" },
  { postId: "p_09", userId: "u_buyer" },
  { postId: "p_11", userId: "u_seller" },
  { postId: "p_06", userId: "u_tang" },
  { postId: "p_01", userId: "u_chen" },
];

const userFollowsData = [
  { followerId: "u_buyer", followingId: "u_chen" },
  { followerId: "u_buyer", followingId: "u_tang" },
  { followerId: "u_buyer", followingId: "u_seller" },
  { followerId: "u_seller", followingId: "u_chen" },
  { followerId: "u_seller", followingId: "u_tang" },
  { followerId: "u_chen", followingId: "u_buyer" },
  { followerId: "u_chen", followingId: "u_tang" },
  { followerId: "u_tang", followingId: "u_buyer" },
  { followerId: "u_tang", followingId: "u_chen" },
];

async function main() {
  loadRootEnv();
  const db = getDb();
  const pool = getPool();
  console.log("正在重置演示数据...");
  await pool.query("SET FOREIGN_KEY_CHECKS=0");
  const tables = [
    "audit_logs", "sensitive_words", "announcements", "notifications", "reports", "reviews",
    "post_comments", "post_favorites", "post_likes", "post_images", "posts", "user_follows",
    "meetup_orders", "messages", "conversations", "recent_views", "favorites", "listing_images",
    "listings", "categories", "balance_transactions", "campus_verifications", "sessions", "verification_codes", "users",
  ];
  for (const table of tables) {
    await pool.query(`TRUNCATE TABLE \`${table}\``);
  }
  await pool.query("SET FOREIGN_KEY_CHECKS=1");

  const passwordHash = await bcrypt.hash("Demo123456!", 10);

  await db.insert(users).values([
    { id: "u_buyer", email: "buyer@demo.edu.cn", passwordHash, name: "林小满", role: "student", school: "青禾大学", studentNo: "2023010208", campusArea: "东校区", bio: "大三新闻系，喜欢淘旧书和胶片相机。", verificationStatus: "verified", creditScore: 102, balanceCents: 52000 },
    { id: "u_seller", email: "seller@demo.edu.cn", passwordHash, name: "陈予安", role: "student", school: "青禾大学", studentNo: "2022030116", campusArea: "西校区", bio: "即将毕业的工科生，出清宿舍好物，都可当面验货。", verificationStatus: "verified", creditScore: 105, balanceCents: 128000 },
    { id: "u_chen", email: "chen@demo.edu.cn", passwordHash, name: "沈清和", role: "student", school: "青禾大学", studentNo: "2024010312", campusArea: "东校区", bio: "爱折腾数码产品，换设备频率有点高。", verificationStatus: "verified", creditScore: 101, balanceCents: 38600 },
    { id: "u_tang", email: "tang@demo.edu.cn", passwordHash, name: "唐可", role: "student", school: "青禾大学", studentNo: "2023080419", campusArea: "北校区", bio: "设计学院研究生，偶尔出一些运动和穿搭闲置。", verificationStatus: "verified", creditScore: 103, balanceCents: 16800 },
    { id: "u_pending", email: "pending@demo.edu.cn", passwordHash, name: "周知夏", role: "student", school: "青禾大学", studentNo: "2025020703", campusArea: "东校区", bio: "刚入学，正在完成校园认证。", verificationStatus: "pending", creditScore: 100, balanceCents: 0 },
    { id: "u_admin", email: "admin@demo.edu.cn", passwordHash, name: "集市管理员", role: "admin", school: "青禾大学", campusArea: "东校区", bio: "维护校园交易秩序。", verificationStatus: "verified", creditScore: 100, balanceCents: 0 },
    ...catalogSellers.map((seller, index) => ({
      id: seller.id,
      email: seller.email,
      passwordHash,
      name: seller.name,
      role: "student" as const,
      school: "青禾大学",
      studentNo: `2022${String(1000 + index).padStart(6, "0")}`,
      campusArea: seller.campusArea,
      bio: seller.bio,
      verificationStatus: "verified" as const,
      creditScore: 102 + (index % 5),
      balanceCents: seller.balanceCents,
    })),
  ]);

  await db.insert(categories).values([
    { id: 1, name: "数码电子", slug: "digital", icon: "Smartphone", color: "#DCEBFF", sortOrder: 1, parentId: null },
    { id: 2, name: "教材书籍", slug: "books", icon: "BookOpen", color: "#FFEFD6", sortOrder: 2, parentId: null },
    { id: 3, name: "生活日用", slug: "daily", icon: "Lamp", color: "#E6F2E2", sortOrder: 3, parentId: null },
    { id: 4, name: "运动户外", slug: "sports", icon: "Bike", color: "#DDF3EF", sortOrder: 4, parentId: null },
    { id: 5, name: "美妆穿搭", slug: "fashion", icon: "Shirt", color: "#FBE5EC", sortOrder: 5, parentId: null },
    { id: 6, name: "票券其他", slug: "others", icon: "Ticket", color: "#ECE8FF", sortOrder: 6, parentId: null },
    ...catalogCategories,
  ]);

  await db.insert(balanceTransactions).values([
    { id: "bt_buyer_gift", userId: "u_buyer", type: "gift", amountCents: 2000, balanceAfterCents: 2000, description: "新人礼金", createdAt: daysAgo(20) },
    { id: "bt_buyer_recharge", userId: "u_buyer", type: "recharge", amountCents: 50000, balanceAfterCents: 52000, description: "演示充值", createdAt: daysAgo(6) },
    { id: "bt_seller_recharge", userId: "u_seller", type: "recharge", amountCents: 128000, balanceAfterCents: 128000, description: "演示充值", createdAt: daysAgo(10) },
    { id: "bt_chen_recharge", userId: "u_chen", type: "recharge", amountCents: 38600, balanceAfterCents: 38600, description: "演示充值", createdAt: daysAgo(8) },
    { id: "bt_tang_gift", userId: "u_tang", type: "gift", amountCents: 6800, balanceAfterCents: 6800, description: "校园活动礼金", createdAt: daysAgo(12) },
    { id: "bt_tang_recharge", userId: "u_tang", type: "recharge", amountCents: 10000, balanceAfterCents: 16800, description: "演示充值", createdAt: daysAgo(4) },
  ]);

  await db.insert(campusVerifications).values([
    { id: "v_pending", userId: "u_pending", school: "青禾大学", studentNo: "2025020703", note: "新生，学生证还在办理中，附校园卡照片。", createdAt: daysAgo(0, 5) },
    { id: "v_buyer", userId: "u_buyer", school: "青禾大学", studentNo: "2023010208", status: "approved", reviewedBy: "u_admin", reviewedAt: daysAgo(30), createdAt: daysAgo(31) },
    { id: "v_seller", userId: "u_seller", school: "青禾大学", studentNo: "2022030116", status: "approved", reviewedBy: "u_admin", reviewedAt: daysAgo(28), createdAt: daysAgo(29) },
  ]);

  for (const item of listingsData) {
    const createdAt = daysAgo(item.days, item.hours ?? 2);
    const isPublished = item.status !== "draft";
    await db.insert(listings).values({
      id: item.id,
      sellerId: item.sellerId,
      categoryId: legacyCategoryMap[item.id] ?? item.categoryId,
      title: item.title,
      description: item.description,
      priceCents: item.price * 100,
      originalPriceCents: item.original ? item.original * 100 : null,
      condition: item.condition,
      campusArea: item.area,
      meetupSpot: item.spot,
      status: item.status,
      viewCount: item.views,
      favoriteCount: item.favorites,
      isNegotiable: item.negotiable ?? true,
      publishedAt: isPublished ? createdAt : null,
      soldAt: item.status === "sold" ? daysAgo(2) : null,
      createdAt,
      updatedAt: createdAt,
    });
    await db.insert(listingImages).values({
      id: `img_${item.id}`,
      listingId: item.id,
      url: `/demo/${item.image}`,
      sortOrder: 0,
    });
  }

  const insertListingsInChunks = async <T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>) => {
    for (let i = 0; i < rows.length; i += 80) await insert(rows.slice(i, i + 80));
  };

  const catalogListingRows = catalogListings.map((item) => {
    const createdAt = daysAgo(item.days, item.hours);
    return {
      id: item.id,
      sellerId: item.sellerId,
      categoryId: item.categoryId,
      title: item.title,
      description: item.description,
      priceCents: item.priceCents,
      originalPriceCents: item.originalPriceCents,
      condition: item.condition,
      campusArea: item.campusArea,
      meetupSpot: item.meetupSpot,
      status: "active" as const,
      viewCount: item.views,
      favoriteCount: item.favorites,
      isNegotiable: true,
      publishedAt: createdAt,
      soldAt: null,
      createdAt,
      updatedAt: createdAt,
    };
  });
  await insertListingsInChunks(catalogListingRows, (chunk) => db.insert(listings).values(chunk));
  const catalogImageRows = catalogListings.map((item) => ({
    id: `img_${item.id}`,
    listingId: item.id,
    url: item.imageUrl,
    sortOrder: 0,
  }));
  await insertListingsInChunks(catalogImageRows, (chunk) => db.insert(listingImages).values(chunk));

  const historyListingRows = catalogHistoricalListings.map((item) => {
    const createdAt = daysAgo(item.days);
    return {
      id: item.id,
      sellerId: item.sellerId,
      categoryId: item.categoryId,
      title: item.title,
      description: item.description,
      priceCents: item.priceCents,
      originalPriceCents: item.originalPriceCents,
      condition: item.condition,
      campusArea: item.campusArea,
      meetupSpot: item.meetupSpot,
      status: "sold" as const,
      viewCount: 50 + item.days,
      favoriteCount: 3,
      isNegotiable: true,
      publishedAt: createdAt,
      soldAt: createdAt,
      createdAt,
      updatedAt: createdAt,
    };
  });
  await db.insert(listings).values(historyListingRows);
  await db.insert(listingImages).values(
    catalogHistoricalListings.map((item) => ({
      id: `img_${item.id}`,
      listingId: item.id,
      url: item.imageUrl,
      sortOrder: 0,
    })),
  );

  const tomorrow = new Date(Date.now() + DAY);
  tomorrow.setHours(15, 0, 0, 0);
  const meetupConfirmed = new Date(Date.now() + DAY);
  meetupConfirmed.setHours(18, 30, 0, 0);
  const meetupDone = daysAgo(2, 3);

  await db.insert(meetupOrders).values([
    {
      id: "o_pending", listingId: "l_26", buyerId: "u_buyer", sellerId: "u_seller", status: "pending_seller",
      meetupAt: tomorrow, meetupSpot: "西区快递驿站", note: "你好，想今晚或明天下午过去看看椅子，方便的话我打车来西区。",
      handoverCode: "318204", expiresAt: hoursFromNow(10), createdAt: daysAgo(0, 3), updatedAt: daysAgo(0, 3),
    },
    {
      id: "o_confirmed", listingId: "l_27", buyerId: "u_buyer", sellerId: "u_chen", status: "confirmed",
      meetupAt: meetupConfirmed, meetupSpot: "图书馆一楼大厅", note: "带平板来，方便的话可以带电脑对比一下显示效果。",
      handoverCode: "482916", expiresAt: new Date(meetupConfirmed.getTime() + DAY), confirmedAt: daysAgo(0, 6), createdAt: daysAgo(1), updatedAt: daysAgo(0, 6),
    },
    {
      id: "o_completed", listingId: "l_28", buyerId: "u_buyer", sellerId: "u_seller", status: "completed",
      meetupAt: meetupDone, meetupSpot: "东区食堂门口", note: "下课后顺路面交。",
      handoverCode: "752041", expiresAt: new Date(meetupDone.getTime() + DAY), confirmedAt: daysAgo(3), completedAt: daysAgo(2), createdAt: daysAgo(3), updatedAt: daysAgo(2),
    },
  ]);

  await db.insert(reviews).values([
    { id: "rv_1", orderId: "o_completed", reviewerId: "u_buyer", revieweeId: "u_seller", rating: 5, content: "书很新，还附了整理好的笔记，交易很愉快。", createdAt: daysAgo(2) },
    { id: "rv_2", orderId: "o_completed", reviewerId: "u_seller", revieweeId: "u_buyer", rating: 5, content: "准时到场，沟通顺畅。", createdAt: daysAgo(2) },
  ]);

  await db.insert(meetupOrders).values(
    catalogHistoricalOrders.map((order) => ({
      id: order.id,
      listingId: order.listingId,
      buyerId: order.buyerId,
      sellerId: order.sellerId,
      status: "completed" as const,
      meetupAt: new Date(order.meetupAt),
      meetupSpot: order.meetupSpot,
      note: order.note,
      handoverCode: order.handoverCode,
      expiresAt: new Date(order.expiresAt),
      confirmedAt: new Date(order.confirmedAt),
      completedAt: new Date(order.completedAt),
      createdAt: new Date(order.createdAt),
      updatedAt: new Date(order.updatedAt),
    })),
  );
  await db.insert(reviews).values(
    catalogHistoricalOrders.flatMap((order) =>
      order.reviews.map((review) => ({
        id: review.id,
        orderId: order.id,
        reviewerId: review.reviewerId,
        revieweeId: review.revieweeId,
        rating: review.rating,
        content: review.content,
        createdAt: new Date(review.createdAt),
      })),
    ),
  );

  const conversationRows = [
    { id: "c_1", listingId: "l_01", buyerId: "u_buyer", sellerId: "u_chen", lastMessageAt: hoursFromNow(-3), lastMessagePreview: "好的，我今晚看看时间，方便的话约图书馆一楼？", buyerUnread: 0, sellerUnread: 1, createdAt: daysAgo(0, 7) },
    { id: "c_2", listingId: "l_27", buyerId: "u_buyer", sellerId: "u_chen", lastMessageAt: daysAgo(0, 8), lastMessagePreview: "好的，谢谢！", buyerUnread: 0, sellerUnread: 0, createdAt: daysAgo(1) },
    { id: "c_3", listingId: "l_02", buyerId: "u_buyer", sellerId: "u_chen", lastMessageAt: daysAgo(2), lastMessagePreview: "收到，那我先看看时间。", buyerUnread: 0, sellerUnread: 0, createdAt: daysAgo(2) },
  ];
  await db.insert(conversations).values(conversationRows);

  await db.insert(messages).values([
    { id: "m_1", conversationId: "c_1", senderId: "u_buyer", type: "text", content: "你好，iPad 还在吗？笔是原装一代吗？", createdAt: daysAgo(0, 7) },
    { id: "m_2", conversationId: "c_1", senderId: "u_chen", type: "text", content: "在的，笔是原装一代，电池健康度 92%，可以来东区当面试。", createdAt: daysAgo(0, 5) },
    { id: "m_3", conversationId: "c_1", senderId: "u_buyer", type: "text", content: "好的，我今晚看看时间，方便的话约图书馆一楼？", createdAt: hoursFromNow(-3) },
    { id: "m_4", conversationId: "c_2", senderId: "u_buyer", type: "system", content: "林小满 申请面交「Kindle Paperwhite 4 8G 黑色」，约定时间 " + meetupConfirmed.toLocaleString("zh-CN") + "，地点 图书馆一楼大厅。", createdAt: daysAgo(1) },
    { id: "m_5", conversationId: "c_2", senderId: "u_chen", type: "text", content: "没问题，明晚见，记得带校园卡。", createdAt: daysAgo(1) },
    { id: "m_6", conversationId: "c_2", senderId: "u_buyer", type: "text", content: "好的，谢谢！", createdAt: daysAgo(0, 8) },
    { id: "m_7", conversationId: "c_3", senderId: "u_buyer", type: "text", content: "耳机还在吗？耳罩有老化吗？", createdAt: daysAgo(2, 3) },
    { id: "m_8", conversationId: "c_3", senderId: "u_chen", type: "text", content: "在的，耳罩去年换过，没有老化。", createdAt: daysAgo(2, 2) },
    { id: "m_9", conversationId: "c_3", senderId: "u_buyer", type: "text", content: "收到，那我先看看时间。", createdAt: daysAgo(2) },
  ]);

  await db.insert(favorites).values([
    { userId: "u_buyer", listingId: "l_01", createdAt: daysAgo(2) },
    { userId: "u_buyer", listingId: "l_16", createdAt: daysAgo(1) },
    { userId: "u_buyer", listingId: "l_20", createdAt: daysAgo(0, 9) },
  ]);
  await db.insert(recentViews).values([
    { userId: "u_buyer", listingId: "l_01", viewedAt: daysAgo(0, 1) },
    { userId: "u_buyer", listingId: "l_27", viewedAt: daysAgo(1) },
  ]);

  const commentCounts = new Map<string, number>();
  for (const comment of postCommentsData) {
    commentCounts.set(comment.postId, (commentCounts.get(comment.postId) ?? 0) + 1);
  }
  for (const post of postsData) {
    const createdAt = daysAgo(post.days, post.hours);
    await db.insert(posts).values({
      id: post.id,
      authorId: post.authorId,
      title: post.title,
      content: post.content,
      category: post.category,
      campusArea: post.area,
      listingId: post.listingId ?? null,
      likeCount: post.likes,
      favoriteCount: post.favorites,
      commentCount: commentCounts.get(post.id) ?? 0,
      viewCount: post.views,
      status: "published",
      createdAt,
      updatedAt: createdAt,
    });
    await db.insert(postImages).values(
      post.images.map((image, index) => ({
        id: `pimg_${post.id}_${index + 1}`,
        postId: post.id,
        url: image.url,
        width: image.width,
        height: image.height,
        sortOrder: index,
        createdAt,
      })),
    );
  }

  await db.insert(postComments).values(
    postCommentsData.map((comment) => ({
      id: comment.id,
      postId: comment.postId,
      authorId: comment.authorId,
      content: comment.content,
      status: "visible" as const,
      createdAt: daysAgo(comment.days, comment.hours),
    })),
  );

  await db.insert(postLikes).values(
    postLikesData.map((like) => ({
      ...like,
      createdAt: daysAgo(0, 2),
    })),
  );

  await db.insert(postFavorites).values(
    postFavoritesData.map((favorite) => ({
      ...favorite,
      createdAt: daysAgo(0, 4),
    })),
  );

  await db.insert(userFollows).values(
    userFollowsData.map((follow) => ({
      ...follow,
      createdAt: daysAgo(3),
    })),
  );

  await db.insert(reports).values([
    { id: "r_1", reporterId: "u_buyer", targetType: "listing", targetId: "l_22", reason: "fake", detail: "香水价格明显低于市场价，描述比较含糊，想请管理员核实。", status: "open", createdAt: daysAgo(0, 4) },
    { id: "r_2", reporterId: "u_seller", targetType: "listing", targetId: "l_04", reason: "other", detail: "误触举报，实际没有问题。", status: "dismissed", handledBy: "u_admin", resolution: "举报人误触，驳回。", createdAt: daysAgo(5), handledAt: daysAgo(4) },
  ]);

  await db.insert(announcements).values([
    { id: 1, title: "毕业季闲置集市本周五开启", content: "本周五下午 15:00 至 18:00，学生活动中心一楼将举办毕业季线下闲置集市，欢迎带上校园卡来现场交流。", isActive: true },
    { id: 2, title: "线下交易请优先选择公共区域", content: "建议约在图书馆、食堂、学生活动中心等有监控的公共区域面交，验货后再确认交接码，不要提前转账。", isActive: true },
    { id: 3, title: "旧通知", content: "这是一条已下线的历史公告。", isActive: false },
  ]);

  await db.insert(sensitiveWords).values([
    { word: "代考" }, { word: "校园贷" }, { word: "博彩" }, { word: "刷单" },
  ]);

  await db.insert(notifications).values([
    { id: "n_1", userId: "u_seller", type: "order", title: "新的面交申请", body: "林小满 想预约「西昊人体工学椅 M57 带脚托」，请及时确认。", link: "/orders", createdAt: daysAgo(0, 3) },
    { id: "n_2", userId: "u_buyer", type: "order", title: "卖家已确认面交", body: "「Kindle Paperwhite 4 8G 黑色」已确认，请按约定时间前往图书馆一楼大厅。", link: "/orders", createdAt: daysAgo(0, 6) },
    { id: "n_3", userId: "u_buyer", type: "order", title: "面交已完成", body: "「传播学概论 第二版」交易完成，快去评价一下这次体验吧。", link: "/orders", readAt: daysAgo(1), createdAt: daysAgo(2) },
    { id: "n_4", userId: "u_pending", type: "system", title: "校园认证已提交", body: "管理员会在一个工作日内完成审核，通过后即可发布闲置。", link: "/me", createdAt: daysAgo(0, 5) },
    { id: "n_5", userId: "u_chen", type: "message", title: "你有 1 条新消息", body: "林小满 在「iPad Air 5 64G 蓝色 带原装笔」的会话中给你留言。", link: "/messages/c_1", createdAt: hoursFromNow(-3) },
    { id: "n_6", userId: "u_tang", type: "post_like", title: "有人赞了你的笔记", body: "你的笔记「第一次小组汇报拿 A，这些细节真的很加分」收到了一个新的赞。", link: "/community/p_05", createdAt: hoursFromNow(-5) },
    { id: "n_7", userId: "u_buyer", type: "post_comment", title: "有人评论了你的笔记", body: "沈清和：三楼靠窗那排确实舒服，下午四点的光特别适合拍照。", link: "/community/p_01", createdAt: hoursFromNow(-1) },
    { id: "n_8", userId: "u_buyer", type: "follow", title: "你有了一位新关注者", body: "有同学关注了你，去主页看看 TA 的笔记吧。", link: "/community/user/u_chen", createdAt: daysAgo(2) },
  ]);

  await db.insert(auditLogs).values([
    { id: "al_1", adminId: "u_admin", action: "dismiss_report", targetType: "report", targetId: "r_2", detail: "举报人误触，驳回。", createdAt: daysAgo(4) },
    { id: "al_2", adminId: "u_admin", action: "approve_verification", targetType: "user", targetId: "u_seller", detail: "核验学生证后通过。", createdAt: daysAgo(28) },
  ]);

  // 确保验证码表为空，避免旧数据干扰
  await db.delete(verificationCodes);
  await db.delete(sessions);

  console.log(`种子数据完成：${listingsData.length + catalogListings.length + catalogHistoricalListings.length} 件闲置（含 ${catalogListings.length} 件商品目录）、${catalogCategories.length + 6} 个分类、${postsData.length} 条校园圈笔记、${6 + catalogSellers.length} 个演示账号，统一密码 Demo123456!`);
  await closeDb();
  process.exit(0);
}

main().catch(async (error) => {
  console.error("种子数据失败", error);
  try {
    await closeDb();
  } catch {
    // ignore
  }
  process.exit(1);
});