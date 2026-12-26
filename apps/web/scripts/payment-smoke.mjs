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
    if (body !== undefined) {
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
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json, text };
  }
  get(path) { return this.req("GET", path); }
  post(path, body) { return this.req("POST", path, body); }
}

async function login(client, email, password = "Demo123456!") {
  const res = await client.post("/api/auth/login", { email, password });
  if (res.status !== 200) throw new Error(`登录失败 ${email}: ${res.status} ${res.text.slice(0, 120)}`);
  return res.json.data;
}

const buyer = new Client("buyer");
const seller = new Client("seller");
const pending = new Client("pending");

console.log("\n[1] 登录与初始余额");
const buyerMe = await login(buyer, "buyer@demo.edu.cn");
const sellerMe = await login(seller, "seller@demo.edu.cn");
await login(pending, "pending@demo.edu.cn");
check(buyerMe.id === "u_buyer" && sellerMe.id === "u_seller", "买家与卖家账号登录成功");
const buyerWallet0 = (await buyer.get("/api/wallet")).json?.data;
const sellerWallet0 = (await seller.get("/api/wallet")).json?.data;
check(buyerWallet0?.balanceCents === 52000, "买家初始余额为 520 元", `balance=${buyerWallet0?.balanceCents}`);
check(sellerWallet0?.balanceCents === 128000, "卖家初始余额为 1280 元", `balance=${sellerWallet0?.balanceCents}`);

console.log("\n[2] 购买前置校验");
let res = await pending.post("/api/orders/purchase", { listingId: "l_06", note: "未认证尝试购买" });
check(res.status === 403, "未完成校园认证的用户不能余额购买", `status=${res.status}`);
res = await seller.post("/api/orders/purchase", { listingId: "l_06", note: "自己买自己" });
check(res.status === 409, "卖家不能购买自己发布的商品", `status=${res.status}`);
res = await buyer.post("/api/orders/purchase", { listingId: "l_01", note: "余额不足测试" });
check(res.status === 402 && /余额不足/.test(res.json?.error ?? ""), "余额不足时返回 402 并提示差额", `status=${res.status} msg=${res.json?.error}`);
const buyerAfterFail = (await buyer.get("/api/wallet")).json?.data;
const sellerAfterFail = (await seller.get("/api/wallet")).json?.data;
check(buyerAfterFail?.balanceCents === 52000 && sellerAfterFail?.balanceCents === 128000, "余额不足扣款失败时双方余额不变");
const l01 = await buyer.req("GET", "/listings/l_01");
check(l01.status === 200 && l01.text.includes("余额购买") && !l01.text.includes("已卖出"), "余额不足时商品仍在售并保留余额购买入口");

console.log("\n[3] 余额直购 l_06（Anker，95 元，卖家 u_seller）");
const admin = new Client("admin");
await login(admin, "admin@demo.edu.cn");
const buyAgain = async () => (await buyer.post("/api/orders/purchase", { listingId: "l_06" })).json.data.id;
const refund = (client, id, action, requestedAt, reason) =>
  client.post(`/api/orders/${id}/refund`, { action, requestedAt, reason });
const orderFor = async id => (await buyer.get("/api/orders")).json.data.orders.find(order => order.id === id);
const balance = async client => (await client.get("/api/wallet")).json.data.balanceCents;
const direct = await buyAgain();
const returns = await Promise.all([refund(buyer, direct, "refund"), refund(buyer, direct, "refund")]);
check(returns.filter(r => r.status === 200).length === 1 && await balance(buyer) === 52000, "确认前并发退款只退一次");
check((await seller.post(`/api/orders/${direct}/confirm`)).status === 409, "已退款不能确认交易");
const raceId = await buyAgain();
const [confirmation, cancellation] = await Promise.all([
  seller.post(`/api/orders/${raceId}/confirm`), refund(buyer, raceId, "refund"),
]);
check([confirmation.status, cancellation.status].sort().join() === "200,409", "同时确认与直接退款只允许一方成功");
if (confirmation.status === 200) {
  await refund(buyer, raceId, "request", undefined, "取消交易");
  await refund(seller, raceId, "approve", (await orderFor(raceId)).refundRequestedAt);
}
check(await balance(buyer) === 52000 && await balance(seller) === 128000, "并发处理后资金守恒");
for (const mode of ["approve", "resolve_refund", "resolve_resume"]) {
  const id = await buyAgain();
  check((await seller.post(`/api/orders/${id}/confirm`)).json.data.status === "frozen", "退款后可重新购买并确认");
  check((await refund(buyer, id, "refund")).status === 409, "确认后禁止直接退款");
  check((await refund(buyer, id, "request", undefined, "无法交付")).json.data.status === "refund_pending", "发起协商退款");
  const at = (await orderFor(id)).refundRequestedAt;
  check((await buyer.post(`/api/orders/${id}/receive`)).status === 409 && await balance(buyer) === 42500, "协商中冻结货款，不能确认收货");
  check((await refund(buyer, id, "approve", at)).status === 409, "买家不能自行同意");
  check((await refund(buyer, id, "escalate", at)).status === 409, "卖家未拒绝且未满 48 小时不能介入");
  if (mode === "approve") {
    check((await refund(seller, id, mode, at)).json.data.status === "refunded", "卖家同意退款");
  } else {
    check((await refund(seller, id, "decline", at, "已约好时间")).status === 200, "卖家拒绝并说明原因");
    check((await refund(buyer, id, "escalate", at)).json.data.status === "disputed", "买家申请客服介入");
    check((await refund(seller, id, mode, at, "越权")).status === 403, "卖家不能裁决");
    check((await admin.get("/admin/refunds")).text.includes(id), "客服后台显示争议订单");
    check((await refund(admin, id, mode, at, "核实站内消息")).status === 200, "客服处理争议");
    if (mode === "resolve_resume") {
      check((await orderFor(id)).status === "frozen" && await balance(seller) === 128000, "驳回后继续冻结");
      check((await refund(buyer, id, "request", undefined, "补充凭证")).status === 200, "补充材料后再次协商");
      check((await refund(seller, id, "approve", at)).status === 409, "不能用旧申请同意新退款");
      await refund(seller, id, "approve", (await orderFor(id)).refundRequestedAt);
    }
  }
  check(await balance(buyer) === 52000 && await balance(seller) === 128000, "退款后双方余额正确");
}
res = await buyer.post("/api/orders/purchase", { listingId: "l_06", note: "今天傍晚图书馆交付可以吗" });
check(res.status === 201 && res.json?.data?.status === "balance_pending", "买家余额支付成功并生成待卖家确认订单", `status=${res.status} ${res.text.slice(0, 120)}`);
const purchaseOrderId = res.json?.data?.id;
check(res.json?.data?.priceCents === 9500, "订单记录实付金额 95 元");

const buyerWallet1 = (await buyer.get("/api/wallet")).json?.data;
const sellerWallet1 = (await seller.get("/api/wallet")).json?.data;
check(buyerWallet1?.balanceCents === 52000 - 9500, "买家余额减少 95 元（520 → 425）", `balance=${buyerWallet1?.balanceCents}`);
check(sellerWallet1?.balanceCents === 128000, "卖家余额不变", `balance=${sellerWallet1?.balanceCents}`);

check(!sellerWallet1.transactions.some(tx => tx.type === "income"), "付款时未产生卖家收入");
check(buyerWallet1.transactions.some(tx => tx.type === "payment" && tx.amountCents === -9500 && tx.balanceAfterCents === 42500), "买家支付流水正确");

const l06 = await buyer.req("GET", "/listings/l_06");
check(l06.status === 200 && l06.text.includes("已卖出") && !l06.text.includes("余额购买 ·"), "支付成功后商品立即下架并显示已卖出");
const search06 = await buyer.get(`/api/listings?q=${encodeURIComponent("Anker 20000mAh")}`);
check(!(search06.json?.data?.items ?? []).some((item) => item.id === "l_06"), "已卖出商品不再出现在逛闲置搜索列表中");
res = await buyer.post("/api/orders/purchase", { listingId: "l_06" });
check(res.status === 409, "已卖出商品不能重复购买", `status=${res.status}`);

const buyerOrders1 = (await buyer.get("/api/orders")).json?.data?.orders ?? [];
const sellerOrders1 = (await seller.get("/api/orders")).json?.data?.orders ?? [];
const bOrder1 = buyerOrders1.find((order) => order.id === purchaseOrderId);
const sOrder1 = sellerOrders1.find((order) => order.id === purchaseOrderId);
check(
  bOrder1?.status === "balance_pending" && bOrder1?.paymentMode === "balance" && bOrder1?.paidCents === 9500 && bOrder1?.handoverCode == null,
  "买家订单列表显示待卖家确认、余额购买与实付金额，不返回交接码",
  JSON.stringify(bOrder1),
);
check(sOrder1?.status === "balance_pending" && sOrder1?.paymentMode === "balance" && sOrder1?.role === "seller", "卖家订单列表同步出现待卖家确认订单");

console.log("\n[4] 协商交付与确认收货、互评");
check((await buyer.post(`/api/orders/${purchaseOrderId}/receive`)).status === 409, "买家不能提前收货");
check((await buyer.post(`/api/orders/${purchaseOrderId}/confirm`)).status === 409, "买家不能代卖家确认");
await seller.post(`/api/orders/${purchaseOrderId}/confirm`);
check(await balance(seller) === 128000, "确认后卖家余额不变");
res = await seller.post(`/api/orders/${purchaseOrderId}/receive`);
check(res.status === 403, "卖家不能替买家确认收货", `status=${res.status}`);
res = await buyer.post(`/api/orders/${purchaseOrderId}/receive`);
check(res.status === 200 && res.json?.data?.status === "completed", "买家确认收货成功，订单完成", `status=${res.status}`);
check(await balance(seller) === 137500, "确认收货后卖家入账");
check((await seller.get("/api/wallet")).json.data.transactions.filter(tx => tx.type === "income" && tx.amountCents === 9500).length === 1, "卖家收入流水唯一");
check((await refund(buyer, purchaseOrderId, "request", undefined, "测试")).status === 409, "交易完成不能退款");
const buyerOrders2 = (await buyer.get("/api/orders")).json?.data?.orders ?? [];
const completedOrder = buyerOrders2.find((order) => order.id === purchaseOrderId);
check(completedOrder?.status === "completed" && completedOrder?.completedAt, "确认收货后订单状态更新为已完成");
res = await buyer.post(`/api/orders/${purchaseOrderId}/receive`);
check(res.status === 409, "已完成订单不能重复确认收货", `status=${res.status}`);
res = await buyer.post(`/api/orders/${purchaseOrderId}/review`, { rating: 5, content: "余额购买很方便，交付也很顺利" });
check(res.status === 201, "余额购买订单完成后买家可以评价", `status=${res.status} ${res.text.slice(0, 80)}`);
res = await seller.post(`/api/orders/${purchaseOrderId}/review`, { rating: 5, content: "买家很好沟通，准时到场" });
check(res.status === 201, "余额购买订单完成后卖家可以回评", `status=${res.status} ${res.text.slice(0, 80)}`);

console.log("\n[5] 并发抢购 l_07（28 元）");
const parallel = await Promise.all(Array.from({ length: 10 }, () => buyer.post("/api/orders/purchase", { listingId: "l_07", note: "并发测试" })));
const created = parallel.filter((item) => item.status === 201);
const conflicts = parallel.filter((item) => item.status === 409);
check(created.length === 1 && conflicts.length === 9, `10 个并发购买请求仅 1 个成功、9 个返回 409`, `201=${created.length} 409=${conflicts.length} other=${parallel.map((p) => p.status).join(",")}`);
const buyerWallet2 = (await buyer.get("/api/wallet")).json?.data;
const sellerWallet2 = (await seller.get("/api/wallet")).json?.data;
check(buyerWallet2?.balanceCents === 42500 - 2800, "并发场景买家只扣款一次（425 → 397）", `balance=${buyerWallet2?.balanceCents}`);
check(sellerWallet2?.balanceCents === 137500, "并发下单不提前入账", `balance=${sellerWallet2?.balanceCents}`);
const concurrentOrderId = created[0]?.json?.data?.id;
const payment07Count = buyerWallet2?.transactions?.filter((tx) => tx.description.includes("高等数学同济第七版")).length ?? 0;
check(payment07Count === 1, "并发场景仅产生一笔 l_07 支付流水", `count=${payment07Count}`);
if (concurrentOrderId) {
  await seller.post(`/api/orders/${concurrentOrderId}/confirm`);
  res = await buyer.post(`/api/orders/${concurrentOrderId}/receive`);
  check(res.status === 200, "并发成交订单可由买家确认收货", `status=${res.status}`);
}

console.log("\n[6] 演示提现");
const beforeWithdraw = (await buyer.get("/api/wallet")).json?.data;
res = await buyer.post("/api/wallet/withdraw", { amountYuan: 50 });
check(res.status === 200 && res.json?.data?.balanceCents === beforeWithdraw.balanceCents - 5000, "演示提现 50 元成功并扣减可用余额", `status=${res.status} ${res.text.slice(0, 100)}`);
check(
  res.json?.data?.transaction?.type === "withdraw" && res.json?.data?.transaction?.amountCents === -5000,
  "提现生成一笔 -50 元余额提现流水",
  JSON.stringify(res.json?.data?.transaction),
);
res = await buyer.post("/api/wallet/withdraw", { amountYuan: 9999 });
check(res.status === 422, "提现金额超过余额时返回 422", `status=${res.status}`);
res = await buyer.post("/api/wallet/withdraw", { amountYuan: 0 });
check(res.status === 422, "提现金额为 0 时校验失败", `status=${res.status}`);
const finalWallet = (await buyer.get("/api/wallet")).json?.data;
check(finalWallet?.balanceCents === 39700 - 5000, "提现后余额与流水一致", `balance=${finalWallet?.balanceCents}`);

console.log(`\n支付与提现冒烟结果：${passed} 通过 / ${failures.length} 失败`);
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}