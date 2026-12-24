import bcrypt from "bcryptjs";
import {
  announcements,
  auditLogs,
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
  recentViews,
  reports,
  reviews,
  sensitiveWords,
  sessions,
  users,
  verificationCodes,
} from "./index";

const DAY = 24 * 60 * 60 * 1000;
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

async function main() {
  loadRootEnv();
  const db = getDb();
  const pool = getPool();
  console.log("正在重置演示数据...");
  await pool.query("SET FOREIGN_KEY_CHECKS=0");
  const tables = [
    "audit_logs", "sensitive_words", "announcements", "notifications", "reports", "reviews",
    "meetup_orders", "messages", "conversations", "recent_views", "favorites", "listing_images",
    "listings", "categories", "campus_verifications", "sessions", "verification_codes", "users",
  ];
  for (const table of tables) {
    await pool.query(`TRUNCATE TABLE \`${table}\``);
  }
  await pool.query("SET FOREIGN_KEY_CHECKS=1");

  const passwordHash = await bcrypt.hash("Demo123456!", 10);

  await db.insert(users).values([
    { id: "u_buyer", email: "buyer@demo.edu.cn", passwordHash, name: "林小满", role: "student", school: "青禾大学", studentNo: "2023010208", campusArea: "东校区", bio: "大三新闻系，喜欢淘旧书和胶片相机。", verificationStatus: "verified", creditScore: 102 },
    { id: "u_seller", email: "seller@demo.edu.cn", passwordHash, name: "陈予安", role: "student", school: "青禾大学", studentNo: "2022030116", campusArea: "西校区", bio: "即将毕业的工科生，出清宿舍好物，都可当面验货。", verificationStatus: "verified", creditScore: 105 },
    { id: "u_chen", email: "chen@demo.edu.cn", passwordHash, name: "沈清和", role: "student", school: "青禾大学", studentNo: "2024010312", campusArea: "东校区", bio: "爱折腾数码产品，换设备频率有点高。", verificationStatus: "verified", creditScore: 101 },
    { id: "u_tang", email: "tang@demo.edu.cn", passwordHash, name: "唐可", role: "student", school: "青禾大学", studentNo: "2023080419", campusArea: "北校区", bio: "设计学院研究生，偶尔出一些运动和穿搭闲置。", verificationStatus: "verified", creditScore: 103 },
    { id: "u_pending", email: "pending@demo.edu.cn", passwordHash, name: "周知夏", role: "student", school: "青禾大学", studentNo: "2025020703", campusArea: "东校区", bio: "刚入学，正在完成校园认证。", verificationStatus: "pending", creditScore: 100 },
    { id: "u_admin", email: "admin@demo.edu.cn", passwordHash, name: "集市管理员", role: "admin", school: "青禾大学", campusArea: "东校区", bio: "维护校园交易秩序。", verificationStatus: "verified", creditScore: 100 },
  ]);

  await db.insert(categories).values([
    { id: 1, name: "数码电子", slug: "digital", icon: "Smartphone", color: "#DCEBFF", sortOrder: 1 },
    { id: 2, name: "教材书籍", slug: "books", icon: "BookOpen", color: "#FFEFD6", sortOrder: 2 },
    { id: 3, name: "生活日用", slug: "daily", icon: "Lamp", color: "#E6F2E2", sortOrder: 3 },
    { id: 4, name: "运动户外", slug: "sports", icon: "Bike", color: "#DDF3EF", sortOrder: 4 },
    { id: 5, name: "美妆穿搭", slug: "fashion", icon: "Shirt", color: "#FBE5EC", sortOrder: 5 },
    { id: 6, name: "票券其他", slug: "others", icon: "Ticket", color: "#ECE8FF", sortOrder: 6 },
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
      categoryId: item.categoryId,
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
  ]);

  await db.insert(auditLogs).values([
    { id: "al_1", adminId: "u_admin", action: "dismiss_report", targetType: "report", targetId: "r_2", detail: "举报人误触，驳回。", createdAt: daysAgo(4) },
    { id: "al_2", adminId: "u_admin", action: "approve_verification", targetType: "user", targetId: "u_seller", detail: "核验学生证后通过。", createdAt: daysAgo(28) },
  ]);

  // 确保验证码表为空，避免旧数据干扰
  await db.delete(verificationCodes);
  await db.delete(sessions);

  console.log(`种子数据完成：${listingsData.length} 件闲置、6 个演示账号，统一密码 Demo123456!`);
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