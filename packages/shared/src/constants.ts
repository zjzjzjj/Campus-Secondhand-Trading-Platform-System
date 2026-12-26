export const APP_NAME = "青禾集市";
export const CAMPUS_NAME = "青禾大学";

export const LISTING_CONDITIONS = [
  { value: "new", label: "全新未拆", hint: "未拆封或几乎未使用" },
  { value: "like_new", label: "几乎全新", hint: "使用痕迹很轻，功能完好" },
  { value: "good", label: "轻微使用", hint: "有正常使用痕迹，不影响使用" },
  { value: "fair", label: "明显使用", hint: "痕迹明显，已如实说明" },
] as const;

export type ListingCondition = (typeof LISTING_CONDITIONS)[number]["value"];

export const CONDITION_LABEL: Record<string, string> = Object.fromEntries(
  LISTING_CONDITIONS.map((item) => [item.value, item.label]),
);

export const LISTING_STATUS_LABEL: Record<string, string> = {
  draft: "草稿",
  active: "在售",
  reserved: "已预约",
  sold: "已卖出",
  removed: "已下架",
};

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_seller: "待卖家确认",
  confirmed: "待面交",
  balance_pending: "待卖家确认",
  frozen: "待收货",
  refund_pending: "退款待处理",
  refund_rejected: "卖家已拒绝退款",
  disputed: "客服介入中",
  refunded: "已退款",
  paid: "待收货",
  completed: "已完成",
  cancelled: "已取消",
  expired: "已超时",
};

export const ORDER_STATUS_HINT: Record<string, string> = {
  pending_seller: "等待卖家确认这次面交申请",
  confirmed: "双方按约定时间地点当面验货交易",
  balance_pending: "已付款，卖家确认前买家可无理由直接退款",
  frozen: "款项已冻结，买家确认收货后转入卖家余额",
  refund_pending: "等待卖家处理退款，款项继续冻结",
  refund_rejected: "可继续协商、撤回申请或申请客服介入，款项仍冻结",
  disputed: "客服正在处理，款项仍冻结。请在站内消息中补充凭证",
  refunded: "实付金额已全额退回买家余额",
  paid: "已支付成功，请和卖家协商线下交付，收到物品后确认收货",
  completed: "交易已完成，可以互相评价",
  cancelled: "订单已取消，商品重新上架",
  expired: "订单超时关闭，商品重新上架",
};

export const CAMPUS_AREAS = [
  "东校区",
  "西校区",
  "北校区",
  "南门生活区",
  "校外周边",
] as const;

export const MEETUP_SPOTS = [
  "图书馆一楼大厅",
  "东区食堂门口",
  "西区快递驿站",
  "学生活动中心",
  "南门咖啡店",
  "体育馆入口",
] as const;

export const SORT_OPTIONS = [
  { value: "latest", label: "最新发布" },
  { value: "price_asc", label: "价格从低到高" },
  { value: "price_desc", label: "价格从高到低" },
  { value: "hot", label: "最多人看" },
] as const;

export type ListingSort = (typeof SORT_OPTIONS)[number]["value"];

export const REPORT_REASONS = [
  { value: "prohibited", label: "违禁或违规物品" },
  { value: "fake", label: "虚假信息或诈骗" },
  { value: "harassment", label: "骚扰或不文明用语" },
  { value: "spam", label: "广告或重复刷屏" },
  { value: "other", label: "其他问题" },
] as const;

export const REPORT_REASON_LABEL: Record<string, string> = Object.fromEntries(
  REPORT_REASONS.map((item) => [item.value, item.label]),
);

export const VERIFICATION_LABEL: Record<string, string> = {
  unverified: "未认证",
  pending: "审核中",
  verified: "已认证",
  rejected: "未通过",
};

export const CONDITIONS = LISTING_CONDITIONS.map((item) => item.value) as [
  ListingCondition,
  ...ListingCondition[],
];

export const MAX_LISTING_IMAGES = 6;
export const PAGE_SIZE = 12;

export const POST_CATEGORIES = [
  { value: "study", label: "学习", hint: "课程笔记、备考打卡、书单和自习日常" },
  { value: "work", label: "工作", hint: "实习、求职、作品集和职场新鲜事" },
  { value: "daily", label: "日常", hint: "食堂探店、校园风景和宿舍生活" },
  { value: "social", label: "交友", hint: "找搭子、社团活动和同好交流" },
  { value: "market", label: "闲置", hint: "晒出好物并关联在售闲置，让同学直接看到" },
] as const;

export type PostCategory = (typeof POST_CATEGORIES)[number]["value"];

export const POST_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  POST_CATEGORIES.map((item) => [item.value, item.label]),
);

export const POST_CATEGORY_HINT: Record<string, string> = Object.fromEntries(
  POST_CATEGORIES.map((item) => [item.value, item.hint]),
);

export const POST_CATEGORY_VALUES = POST_CATEGORIES.map((item) => item.value) as [
  PostCategory,
  ...PostCategory[],
];

export const MAX_POST_IMAGES = 6;
export const MAX_POST_TITLE = 30;
export const MAX_POST_CONTENT = 1000;
export const POST_PAGE_SIZE = 12;