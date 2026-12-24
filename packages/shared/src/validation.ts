import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("请输入正确的邮箱地址")
  .max(190, "邮箱过长");

const passwordSchema = z
  .string()
  .min(8, "密码至少 8 位")
  .max(72, "密码最多 72 位")
  .regex(/[A-Za-z]/, "密码需包含字母")
  .regex(/\d/, "密码需包含数字");

export const sendCodeSchema = z.object({
  email: emailSchema,
  purpose: z.enum(["register"]).default("register"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "昵称至少 2 个字").max(24, "昵称最多 24 个字"),
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, "请输入 6 位验证码"),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "请输入密码"),
});

export const verificationSchema = z.object({
  school: z.string().trim().min(2, "请填写学校名称").max(60),
  studentNo: z
    .string()
    .trim()
    .min(4, "学号至少 4 位")
    .max(24, "学号最多 24 位")
    .regex(/^[A-Za-z0-9-]+$/, "学号只能包含字母、数字和短横线"),
  note: z.string().trim().max(200, "补充说明最多 200 字").optional().default(""),
  proofUrl: z.string().trim().max(500).optional().nullable(),
});

const optionalYuan = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.coerce
    .number({ invalid_type_error: "请输入有效价格" })
    .min(0, "价格不能为负数")
    .max(999999, "价格过高")
    .nullable(),
);

export const listingInputSchema = z.object({
  title: z.string().trim().min(4, "标题至少 4 个字").max(60, "标题最多 60 个字"),
  description: z
    .string()
    .trim()
    .min(10, "请至少用 10 个字描述物品")
    .max(2000, "描述最多 2000 字"),
  categoryId: z.coerce.number().int().positive("请选择分类"),
  priceYuan: z.coerce
    .number({ invalid_type_error: "请输入有效价格" })
    .min(0, "价格不能为负数")
    .max(999999, "价格过高"),
  originalPriceYuan: optionalYuan,
  condition: z.enum(["new", "like_new", "good", "fair"], {
    errorMap: () => ({ message: "请选择成色" }),
  }),
  campusArea: z.string().trim().min(1, "请选择校区区域").max(30),
  meetupSpot: z.string().trim().min(2, "请填写面交地点").max(80),
  isNegotiable: z.boolean().optional().default(true),
  imageUrls: z
    .array(z.string().trim().min(1).max(500))
    .min(1, "至少上传一张图片")
    .max(6, "最多上传 6 张图片"),
  status: z.enum(["draft", "active"]).optional().default("active"),
});

export const messageInputSchema = z
  .object({
    type: z.enum(["text", "image"]).default("text"),
    content: z.string().trim().max(1000, "消息最多 1000 字").optional().default(""),
    imageUrl: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "text" && value.content.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["content"], message: "消息不能为空" });
    }
    if (value.type === "image" && !value.imageUrl) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["imageUrl"], message: "请上传图片" });
    }
  });

export const orderCreateSchema = z.object({
  listingId: z.string().min(1, "缺少商品编号"),
  meetupAt: z
    .string()
    .min(1, "请选择面交时间")
    .refine((value) => !Number.isNaN(Date.parse(value)), "面交时间格式不正确")
    .refine(
      (value) => new Date(value).getTime() > Date.now() + 10 * 60 * 1000,
      "面交时间需晚于当前时间至少 10 分钟",
    )
    .refine(
      (value) => new Date(value).getTime() < Date.now() + 14 * 24 * 60 * 60 * 1000,
      "面交时间请在两周以内",
    ),
  meetupSpot: z.string().trim().min(2, "请填写面交地点").max(120),
  note: z.string().trim().max(200, "备注最多 200 字").optional().default(""),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "评分最低 1 星").max(5, "评分最高 5 星"),
  content: z.string().trim().max(300, "评价最多 300 字").optional().default(""),
});

export const handoverCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{4,6}$/, "请输入正确的交接码"),
});

export const reportCreateSchema = z.object({
  targetType: z.enum(["listing", "user", "message", "post", "comment"]),
  targetId: z.string().min(1),
  reason: z.enum(["prohibited", "fake", "harassment", "spam", "other"]),
  detail: z.string().trim().max(300, "补充说明最多 300 字").optional().default(""),
});

export const postImageItemSchema = z.object({
  url: z.string().trim().min(1, "图片地址不能为空").max(500),
  width: z.coerce.number().int().min(1).max(20000).default(1200),
  height: z.coerce.number().int().min(1).max(20000).default(1600),
});

export const postInputSchema = z.object({
  title: z.string().trim().min(2, "标题至少 2 个字").max(30, "标题最多 30 个字"),
  content: z
    .string()
    .trim()
    .min(10, "正文至少写 10 个字，和大家多分享一点")
    .max(1000, "正文最多 1000 个字"),
  category: z.enum(["study", "work", "daily", "social", "market"]),
  campusArea: z.string().trim().min(1, "请选择校区区域").max(30),
  listingId: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().trim().max(36).nullable(),
  ),
  images: z
    .array(postImageItemSchema)
    .min(1, "至少上传一张图片")
    .max(6, "最多上传 6 张图片"),
});

export const postCommentSchema = z.object({
  content: z.string().trim().min(1, "评论不能为空").max(300, "评论最多 300 个字"),
});

export const adminPostVisibilitySchema = z.object({
  action: z.enum(["hide", "restore"]),
  note: z.string().trim().max(200).optional().default(""),
});

export const adminVerificationSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(200).optional().default(""),
});

export const adminListingSchema = z.object({
  action: z.enum(["remove", "restore"]),
  note: z.string().trim().max(200).optional().default(""),
});

export const adminReportSchema = z.object({
  action: z.enum(["takedown", "ban", "dismiss"]),
  note: z.string().trim().max(300).optional().default(""),
});

export const adminUserSchema = z.object({
  action: z.enum(["ban", "unban"]),
  note: z.string().trim().max(200).optional().default(""),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "分类名至少 2 个字").max(20),
  parentId: z.preprocess(
    (value) => (value === "" || value === undefined || value === null ? null : value),
    z.coerce.number().int().positive("父级分类无效").nullable(),
  ),
  icon: z.string().trim().max(30).optional().default("Package"),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "颜色需为十六进制色值").optional().default("#E8F0E8"),
});

export const walletRechargeSchema = z.object({
  amountYuan: z.coerce
    .number({ invalid_type_error: "请输入有效充值金额" })
    .min(1, "最低充值 1 元")
    .max(5000, "单次最多充值 5000 元")
    .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, "金额最多保留两位小数"),
});

export const walletWithdrawSchema = z.object({
  amountYuan: z.coerce
    .number({ invalid_type_error: "请输入有效提现金额" })
    .min(1, "最低提现 1 元")
    .max(5000, "单次最多提现 5000 元")
    .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, "金额最多保留两位小数"),
});

export const purchaseOrderSchema = z.object({
  listingId: z.string().trim().min(1, "缺少商品编号").max(36),
  note: z.string().trim().max(200, "留言最多 200 个字").optional().default(""),
});

export const aiSearchAdvisorSchema = z.object({
  query: z.string().trim().min(2, "说说你想找什么吧").max(120, "描述最多 120 个字"),
});

export const announcementInputSchema = z.object({
  title: z.string().trim().min(2, "标题至少 2 个字").max(80),
  content: z.string().trim().min(4, "内容至少 4 个字").max(300),
});

export const sensitiveWordInputSchema = z.object({
  word: z.string().trim().min(1, "请输入敏感词").max(30),
});

export const aiImageWriterSchema = z.object({
  mode: z.enum(["listing", "post"]),
  imageUrls: z
    .array(z.string().trim().min(1, "图片地址不能为空").max(500))
    .min(1, "请先上传一张图片")
    .max(4, "最多选择 4 张图片进行识图"),
  title: z.string().trim().max(60, "标题最多 60 个字").optional().default(""),
  description: z.string().trim().max(2000, "描述最多 2000 个字").optional().default(""),
  categoryName: z.string().trim().max(30).optional().default(""),
  condition: z.string().trim().max(20).optional().default(""),
  priceYuan: z.coerce
    .number({ invalid_type_error: "价格格式不正确" })
    .min(0, "价格不能为负数")
    .max(999999, "价格过高")
    .nullable()
    .optional(),
  originalPriceYuan: z.coerce
    .number({ invalid_type_error: "原价格式不正确" })
    .min(0, "原价不能为负数")
    .max(999999, "原价过高")
    .nullable()
    .optional(),
  campusArea: z.string().trim().max(30).optional().default(""),
  extraPrompt: z.string().trim().max(200, "补充说明最多 200 个字").optional().default(""),
});

export const listingAiSchema = z.object({
  action: z.enum(["generate", "optimize", "estimate"]),
  title: z.string().trim().max(60, "标题最多 60 个字").optional().default(""),
  description: z.string().trim().max(2000, "描述最多 2000 个字").optional().default(""),
  categoryName: z.string().trim().max(30).optional().default(""),
  condition: z.string().trim().max(20).optional().default(""),
  priceYuan: z.coerce
    .number({ invalid_type_error: "价格格式不正确" })
    .min(0, "价格不能为负数")
    .max(999999, "价格过高")
    .nullable()
    .optional(),
  originalPriceYuan: z.coerce
    .number({ invalid_type_error: "原价格式不正确" })
    .min(0, "原价不能为负数")
    .max(999999, "原价过高")
    .nullable()
    .optional(),
  campusArea: z.string().trim().max(30).optional().default(""),
  extraPrompt: z.string().trim().max(200, "补充说明最多 200 个字").optional().default(""),
});