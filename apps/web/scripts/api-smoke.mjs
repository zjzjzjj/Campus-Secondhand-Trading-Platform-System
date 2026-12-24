import sharp from "sharp";

const BASE = process.env.BASE_URL || "http://localhost:3000";
let passed = 0;
const failures = [];

function check(condition, name, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

class Client {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }
  async req(method, path, body) {
    const headers = {};
    if (this.cookies.size > 0) {
      headers.cookie = Array.from(this.cookies.entries()).map(([k, v]) => `${k}=${v}`).join("; ");
    }
    let payload;
    if (body instanceof FormData) {
      payload = body;
    } else if (body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${BASE}${path}`, { method, headers, body: payload, redirect: "manual" });
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(";");
      const index = pair.indexOf("=");
      const key = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (!value || /max-age=0/i.test(raw)) this.cookies.delete(key);
      else this.cookies.set(key, value);
    }
    let json = null;
    const text = await res.text();
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json, text, headers: res.headers };
  }
  get(path) { return this.req("GET", path); }
  post(path, body) { return this.req("POST", path, body); }
  patch(path, body) { return this.req("PATCH", path, body); }
}

async function login(client, email, password = "Demo123456!") {
  const res = await client.post("/api/auth/login", { email, password });
  if (res.status !== 200) throw new Error(`登录失败 ${email}: ${res.status} ${res.text.slice(0, 120)}`);
  return res.json.data;
}

const unique = Date.now().toString(36);
const testEmail = `smoke_${unique}@demo.edu.cn`;
const password = "SmokeTest123";
const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000);
tomorrow.setMinutes(0, 0, 0);

console.log("\n[1] 注册、验证码与会话");
const seller = new Client("new-seller");
let res = await seller.post("/api/auth/send-code", { email: testEmail, purpose: "register" });
check(res.status === 200 && /^\d{6}$/.test(res.json?.data?.devCode ?? ""), "发送邮箱验证码并返回演示验证码");
const code = res.json?.data?.devCode;
res = await seller.post("/api/auth/register", { name: "冒烟测试员", email: testEmail, code: "000000", password });
check(res.status === 422, "错误验证码被拒绝", `status=${res.status}`);
res = await seller.post("/api/auth/register", { name: "冒烟测试员", email: testEmail, code, password });
check(res.status === 201, "使用正确验证码完成注册", `status=${res.status} ${res.text.slice(0, 100)}`);
res = await seller.get("/api/auth/me");
check(res.status === 200 && res.json?.data?.user?.verificationStatus === "unverified", "注册后会话生效且为未认证状态");

console.log("\n[2] 未认证权限与图片上传");
res = await seller.post("/api/listings", {
  title: "未认证发布测试", description: "这是一段超过十个字的测试描述内容。", categoryId: 31,
  priceYuan: 10, condition: "good", campusArea: "东校区", meetupSpot: "图书馆一楼大厅", imageUrls: ["/demo/lamp.svg"],
});
check(res.status === 403, "未认证用户不能发布闲置", `status=${res.status}`);
res = await seller.post("/api/orders", { listingId: "l_01", meetupAt: tomorrow.toISOString(), meetupSpot: "图书馆一楼大厅" });
check(res.status === 403, "未认证用户不能发起面交", `status=${res.status}`);

const tinyPng = await sharp({
  create: { width: 64, height: 48, channels: 3, background: { r: 216, g: 242, b: 139 } },
})
  .png()
  .toBuffer();
const form = new FormData();
form.append("file", new Blob([tinyPng], { type: "image/png" }), "tiny.png");
res = await seller.post("/api/upload", form);
check(res.status === 201 && res.json?.data?.url?.startsWith("/api/files/listings/"), "上传图片并压缩为 WebP", `status=${res.status} ${res.text.slice(0, 120)}`);
const uploadedUrl = res.json?.data?.url;
if (uploadedUrl) {
  const fileRes = await fetch(`${BASE}${uploadedUrl}`);
  check(fileRes.status === 200 && fileRes.headers.get("content-type") === "image/webp", "上传后的图片可通过接口读取");
}

console.log("\n[3] 校园认证审核");
res = await seller.post("/api/verification", { school: "青禾大学", studentNo: "2026" + unique.slice(-6), note: "冒烟测试认证" });
check(res.status === 201, "提交校园认证申请", `status=${res.status} ${res.text.slice(0, 100)}`);
const admin = new Client("admin");
await login(admin, "admin@demo.edu.cn");
res = await admin.get("/api/admin/verifications?status=pending");
check(res.status === 200, "管理员读取待审核认证列表");
const pendingRecord = res.json?.data?.verifications?.find((item) => item.userEmail === testEmail);
check(Boolean(pendingRecord), "待审核列表包含新提交的申请");
if (pendingRecord) {
  res = await admin.post(`/api/admin/verifications/${pendingRecord.id}`, { action: "approve", note: "资料清晰" });
  check(res.status === 200, "管理员通过校园认证", `status=${res.status}`);
}
res = await seller.get("/api/auth/me");
check(res.json?.data?.user?.verificationStatus === "verified", "认证通过后用户状态变为已认证");
const buyer = new Client("buyer");
await login(buyer, "buyer@demo.edu.cn");
res = await buyer.post(`/api/admin/verifications/${pendingRecord?.id ?? "x"}`, { action: "approve", note: "" });
check(res.status === 403, "普通用户不能调用管理员接口", `status=${res.status}`);

console.log("\n[4] 发布闲置与敏感词拦截");
const baseListing = {
  title: "冒烟测试护眼台灯 " + unique,
  description: "这是一段用于冒烟测试的完整描述，台灯成色很好，支持当面验货。",
  categoryId: 31, priceYuan: 88, originalPriceYuan: 199, condition: "like_new",
  campusArea: "东校区", meetupSpot: "图书馆一楼大厅", isNegotiable: true,
  imageUrls: [uploadedUrl || "/demo/lamp.svg"], status: "active",
};
res = await seller.post("/api/listings", { ...baseListing, title: "代考测试" + unique });
check(res.status === 422, "包含敏感词的闲置被拦截", `status=${res.status} ${res.text.slice(0, 80)}`);
res = await seller.post("/api/listings", baseListing);
check(res.status === 201 && Boolean(res.json?.data?.id), "认证用户成功发布闲置", `status=${res.status} ${res.text.slice(0, 100)}`);
const listingId = res.json?.data?.id;
res = await seller.get(`/listings/${listingId}`);
check(res.status === 200 && res.text.includes("冒烟测试护眼台灯"), "商品详情页可访问且展示标题");
res = await buyer.get(`/api/listings?q=${encodeURIComponent("冒烟测试护眼台灯")}`);
check(res.status === 200 && res.json?.data?.items?.some((item) => item.id === listingId), "搜索接口可检索到新发布的闲置");
res = await seller.post("/api/orders", { listingId, meetupAt: tomorrow.toISOString(), meetupSpot: "图书馆一楼大厅" });
check(res.status === 409, "卖家不能预约自己发布的商品", `status=${res.status}`);

console.log("\n[5] 收藏与聊天");
res = await buyer.post(`/api/listings/${listingId}/favorite`, {});
check(res.status === 200 && res.json?.data?.favorited === true, "收藏闲置");
res = await buyer.post(`/api/listings/${listingId}/favorite`, {});
check(res.status === 200 && res.json?.data?.favorited === false, "再次点击取消收藏");
res = await buyer.post("/api/conversations", { listingId });
check(res.status === 200 && Boolean(res.json?.data?.id), "买家发起会话");
const conversationId = res.json?.data?.id;
res = await buyer.post(`/api/conversations/${conversationId}/messages`, { type: "text", content: "你好，请问台灯还在吗？" });
check(res.status === 201 && res.json?.data?.message?.content?.includes("台灯"), "买家发送聊天消息");
res = await seller.get(`/api/conversations/${conversationId}/messages`);
check(res.status === 200 && res.json?.data?.messages?.some((m) => m.content.includes("台灯还在吗")), "卖家可读取会话消息");
res = await seller.post(`/api/conversations/${conversationId}/read`, {});
check(res.status === 200, "卖家标记会话已读");
res = await buyer.post(`/api/conversations/${conversationId}/messages`, { type: "text", content: "支持代考吗" });
check(res.status === 201 && res.json?.data?.masked === true && !res.json?.data?.message?.content?.includes("代考"), "聊天敏感词自动打码");

console.log("\n[6] 拒绝/取消与并发预约状态机");
const secondTitle = "冒烟测试折叠桌 " + unique;
res = await seller.post("/api/listings", { ...baseListing, title: secondTitle, priceYuan: 45 });
check(res.status === 201, "发布第二件用于拒绝/取消流程的闲置", `status=${res.status}`);
const secondListingId = res.json?.data?.id;
const secondOrderBody = { listingId: secondListingId, meetupAt: tomorrow.toISOString(), meetupSpot: "二食堂门口", note: "拒绝与取消测试" };
res = await buyer.post("/api/orders", secondOrderBody);
check(res.status === 201, "买家对第二件闲置发起预约", `status=${res.status}`);
const rejectOrderId = res.json?.data?.id;
res = await seller.post(`/api/orders/${rejectOrderId}/reject`, {});
check(res.status === 200, "卖家拒绝面交申请", `status=${res.status}`);
res = await buyer.get(`/api/listings?q=${encodeURIComponent(secondTitle)}`);
check(res.json?.data?.items?.some((item) => item.id === secondListingId), "卖家拒绝后商品恢复在售并可再次被检索");
res = await buyer.post("/api/orders", secondOrderBody);
check(res.status === 201, "商品释放后买家可再次发起预约", `status=${res.status}`);
const cancelOrderId = res.json?.data?.id;
res = await buyer.post(`/api/orders/${cancelOrderId}/cancel`, { reason: "时间冲突，先取消" });
check(res.status === 200, "买家取消待确认订单", `status=${res.status}`);
res = await buyer.get(`/api/listings?q=${encodeURIComponent(secondTitle)}`);
check(res.json?.data?.items?.some((item) => item.id === secondListingId), "买家取消后商品恢复在售");
res = await buyer.post("/api/orders", secondOrderBody);
check(res.status === 201, "取消后仍可重新预约", `status=${res.status}`);

const orderBody = { listingId, meetupAt: tomorrow.toISOString(), meetupSpot: "图书馆一楼大厅", note: "冒烟测试面交" };
const concurrent = await Promise.all(Array.from({ length: 20 }, () => buyer.post("/api/orders", orderBody)));
const created = concurrent.filter((r) => r.status === 201);
const conflicts = concurrent.filter((r) => r.status === 409);
check(created.length === 1, "20 个并发预约只成功 1 个", `201=${created.length}, others=${concurrent.map((r) => r.status).join(",")}`);
check(conflicts.length === 19, "其余并发请求返回 409 冲突", `409=${conflicts.length}`);
const orderId = created[0]?.json?.data?.id;

res = await seller.get("/api/orders");
let sellerOrder = res.json?.data?.orders?.find((order) => order.id === orderId);
check(Boolean(sellerOrder) && sellerOrder.status === "pending_seller", "卖家订单列表出现待确认订单");
check(sellerOrder?.handoverCode == null, "待确认阶段不返回交接码");
res = await seller.post(`/api/orders/${orderId}/confirm`, {});
check(res.status === 200, "卖家确认面交", `status=${res.status} ${res.text.slice(0, 100)}`);
res = await buyer.get("/api/orders");
let buyerOrder = res.json?.data?.orders?.find((order) => order.id === orderId);
check(buyerOrder?.status === "confirmed" && /^\d{6}$/.test(buyerOrder?.handoverCode ?? ""), "确认后买家看到 6 位交接码");
const handoverCode = buyerOrder?.handoverCode;
res = await seller.get("/api/orders");
sellerOrder = res.json?.data?.orders?.find((order) => order.id === orderId);
check(sellerOrder?.handoverCode == null, "确认后卖家接口仍不返回交接码明文");
res = await seller.post(`/api/orders/${orderId}/complete`, { code: "000000" });
check(res.status === 422, "错误交接码无法完成交易", `status=${res.status}`);
res = await buyer.post(`/api/orders/${orderId}/complete`, { code: handoverCode });
check(res.status === 403, "买家不能自行核验交接码", `status=${res.status}`);
res = await seller.post(`/api/orders/${orderId}/complete`, { code: handoverCode });
check(res.status === 200, "卖家输入正确交接码完成交易", `status=${res.status} ${res.text.slice(0, 100)}`);
res = await buyer.get(`/listings/${listingId}`);
check(res.text.includes("已售出"), "交易完成后商品页显示已售出");
res = await buyer.post("/api/orders", orderBody);
check(res.status === 409, "已售出商品不能再次预约", `status=${res.status}`);

console.log("\n[7] 评价、举报与后台治理");
res = await buyer.post(`/api/orders/${orderId}/review`, { rating: 5, content: "台灯很新，卖家人很好" });
check(res.status === 201, "买家提交评价");
res = await buyer.post(`/api/orders/${orderId}/review`, { rating: 5, content: "重复评价" });
check(res.status === 409, "同一订单不能重复评价");
res = await seller.post(`/api/orders/${orderId}/review`, { rating: 4, content: "买家很准时" });
check(res.status === 201, "卖家回评");
res = await seller.get("/api/auth/me");
check(res.json?.data?.user?.creditScore === 101, "完成交易后卖家信用分加 1", `credit=${res.json?.data?.user?.creditScore}`);

res = await buyer.post("/api/reports", { targetType: "listing", targetId: listingId, reason: "spam", detail: "冒烟测试举报" });
check(res.status === 201 && Boolean(res.json?.data?.id), "提交举报", `status=${res.status} ${res.text.slice(0, 100)}`);
const reportId = res.json?.data?.id;
res = await buyer.post("/api/reports", { targetType: "listing", targetId: listingId, reason: "spam", detail: "重复举报" });
check(res.status === 409, "重复举报被拦截", `status=${res.status}`);
res = await buyer.post(`/api/admin/reports/${reportId}`, { action: "dismiss", note: "越权测试" });
check(res.status === 403, "普通用户不能处理举报", `status=${res.status}`);
res = await admin.post(`/api/admin/reports/${reportId}`, { action: "dismiss", note: "经核实为测试举报，驳回" });
check(res.status === 200, "管理员驳回举报并结案", `status=${res.status} ${res.text.slice(0, 100)}`);
res = await admin.post(`/api/admin/reports/${reportId}`, { action: "dismiss", note: "重复处理" });
check(res.status === 409, "已处理举报不能重复结案", `status=${res.status}`);

res = await admin.post(`/api/admin/users/u_tang`, { action: "ban", note: "冒烟测试封禁" });
check(res.status === 200, "管理员封禁用户", `status=${res.status}`);
const tang = new Client("tang");
res = await tang.post("/api/auth/login", { email: "tang@demo.edu.cn", password: "Demo123456!" });
check(res.status === 403, "被封禁用户无法登录", `status=${res.status}`);
res = await admin.post(`/api/admin/users/u_tang`, { action: "unban", note: "解除冒烟测试封禁" });
check(res.status === 200, "管理员解除封禁");

console.log("\n[8] 退出登录与未登录保护");
res = await buyer.post("/api/auth/logout", {});
check(res.status === 200, "退出登录");
res = await buyer.get("/api/orders");
check(res.status === 401, "退出后访问订单接口返回 401", `status=${res.status}`);

console.log(`\n========== 冒烟测试结果：${passed} 通过，${failures.length} 失败 ==========`);
for (const failure of failures) console.log("FAIL:", failure);
process.exit(failures.length > 0 ? 1 : 0);