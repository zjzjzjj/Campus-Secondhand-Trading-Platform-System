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
check(l01.status === 200 && l01.text.includes("余额购买") && !l01.text.includes("已售出"), "余额不足时商品仍在售并保留余额购买入口");

console.log("\n[3] 余额直购 l_06（Keychron K3，95 元，卖家 u_seller）");
res = await buyer.post("/api/orders/purchase", { listingId: "l_06", note: "今天傍晚图书馆交付可以吗" });
check(res.status === 201 && res.json?.data?.status === "paid", "买家余额支付成功并生成待收货订单", `status=${res.status} ${res.text.slice(0, 120)}`);
const purchaseOrderId = res.json?.data?.id;
check(res.json?.data?.priceCents === 9500, "订单记录实付金额 95 元");

const buyerWallet1 = (await buyer.get("/api/wallet")).json?.data;
const sellerWallet1 = (await seller.get("/api/wallet")).json?.data;
check(buyerWallet1?.balanceCents === 52000 - 9500, "买家余额减少 95 元（520 → 425）", `balance=${buyerWallet1?.balanceCents}`);
check(sellerWallet1?.balanceCents === 128000 + 9500, "卖家余额增加 95 元（1280 → 1375）", `balance=${sellerWallet1?.balanceCents}`);
const buyerPayTx = buyerWallet1?.transactions?.[0];
const sellerIncomeTx = sellerWallet1?.transactions?.[0];
check(
  buyerPayTx?.type === "payment" && buyerPayTx?.amountCents === -9500 && buyerPayTx?.balanceAfterCents === 42500,
  "买家新增一笔 -95 元订单支付流水",
  JSON.stringify(buyerPayTx),
);
check(
  sellerIncomeTx?.type === "income" && sellerIncomeTx?.amountCents === 9500 && sellerIncomeTx?.balanceAfterCents === 137500,
  "卖家新增一笔 +95 元售出货款流水",
  JSON.stringify(sellerIncomeTx),
);

const l06 = await buyer.req("GET", "/listings/l_06");
check(l06.status === 200 && l06.text.includes("已售出") && !l06.text.includes("余额购买 ·"), "支付成功后商品立即下架并显示已售出");
const search06 = await buyer.get(`/api/listings?q=${encodeURIComponent("Anker 20000mAh")}`);
check(!(search06.json?.data?.items ?? []).some((item) => item.id === "l_06"), "已售出商品不再出现在逛闲置搜索列表中");
res = await buyer.post("/api/orders/purchase", { listingId: "l_06" });
check(res.status === 409, "已售出商品不能重复购买", `status=${res.status}`);

const buyerOrders1 = (await buyer.get("/api/orders")).json?.data?.orders ?? [];
const sellerOrders1 = (await seller.get("/api/orders")).json?.data?.orders ?? [];
const bOrder1 = buyerOrders1.find((order) => order.id === purchaseOrderId);
const sOrder1 = sellerOrders1.find((order) => order.id === purchaseOrderId);
check(
  bOrder1?.status === "paid" && bOrder1?.paymentMode === "balance" && bOrder1?.paidCents === 9500 && bOrder1?.handoverCode == null,
  "买家订单列表显示待收货、余额购买与实付金额，不返回交接码",
  JSON.stringify(bOrder1),
);
check(sOrder1?.status === "paid" && sOrder1?.paymentMode === "balance" && sOrder1?.role === "seller", "卖家订单列表同步出现待收货订单");

console.log("\n[4] 协商交付与确认收货、互评");
res = await seller.post(`/api/orders/${purchaseOrderId}/receive`);
check(res.status === 403, "卖家不能替买家确认收货", `status=${res.status}`);
res = await buyer.post(`/api/orders/${purchaseOrderId}/receive`);
check(res.status === 200 && res.json?.data?.status === "completed", "买家确认收货成功，订单完成", `status=${res.status}`);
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
check(sellerWallet2?.balanceCents === 137500 + 2800, "并发场景卖家只入账一次（1375 → 1403）", `balance=${sellerWallet2?.balanceCents}`);
const concurrentOrderId = created[0]?.json?.data?.id;
const payment07Count = buyerWallet2?.transactions?.filter((tx) => tx.description.includes("高等数学同济第七版")).length ?? 0;
check(payment07Count === 1, "并发场景仅产生一笔 l_07 支付流水", `count=${payment07Count}`);
if (concurrentOrderId) {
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