# REST 接口说明

所有接口位于 `apps/web/src/app/api` 下，共 44 个 Route Handler。响应统一为 JSON：

```json
{ "ok": true, "data": { } }
```

```json
{ "ok": false, "error": "面向用户的中文错误提示" }
```

- 认证方式：浏览器会话 Cookie `campus_session`（`HttpOnly`、`SameSite=Lax`）。
- 常见状态码：`200/201` 成功，`400` 业务参数错误，`401` 未登录或会话失效，`403` 无权限/未认证/被封禁，`404` 资源不存在，`409` 冲突（重复预约、重复举报、已评价等），`422` 校验失败（含敏感词拦截），`429` 操作过于频繁，`500` 未处理异常。
- 未特别说明的接口均需登录；`管理员` 表示需要 `role=admin`。

## 认证与账号

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/send-code` | 公开 | 发送注册验证码；演示模式返回 `devCode` | `{ email, purpose?: "register" }` |
| POST | `/api/auth/register` | 公开 | 注册并自动登录 | `{ name, email, code, password }` |
| POST | `/api/auth/login` | 公开 | 登录，写入会话 Cookie | `{ email, password }` |
| POST | `/api/auth/logout` | 登录 | 注销当前会话并清除 Cookie | — |
| GET | `/api/auth/me` | 登录 | 返回当前会话用户信息 | — |
| POST | `/api/verification` | 登录 | 提交校园认证申请 | `{ school, studentNo, note?, proofUrl? }` |

密码要求至少 8 位并同时包含字母与数字。验证码 10 分钟有效，发送间隔 30 秒，同一 IP + 邮箱 10 分钟最多 5 次。

## 闲置与文件

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| GET | `/api/listings` | 公开 | 列表与搜索；查询参数 `q`、`category`、`condition`、`area`、`sort`、`page` | — |
| POST | `/api/listings` | 已认证 | 发布闲置；标题/描述命中敏感词返回 422 | `listingInputSchema` |
| PATCH | `/api/listings/[id]` | 发布者/管理员 | 传入 `{ action }` 执行状态操作，或传入完整 `listingInputSchema` 编辑内容 | 见下方说明 |
| DELETE | `/api/listings/[id]` | 发布者 | 删除草稿 | — |
| POST | `/api/listings/[id]/favorite` | 已认证 | 切换收藏状态 | — |
| POST | `/api/upload` | 已认证 | 表单字段 `file`，转 WebP 并返回 `{ url }` | `multipart/form-data` |
| GET | `/api/files/[...key]` | 公开 | 读取已上传图片，校验键格式并返回 WebP 字节流 | — |

`listingInputSchema` 关键字段：`title`（4–60 字）、`description`（10–2000 字）、`categoryId`、`priceYuan`、`originalPriceYuan?`、`condition`（`new/like_new/good/fair`）、`campusArea`、`meetupSpot`、`isNegotiable?`、`imageUrls`（1–6 张）、`status?`（`draft/active`）。

`categoryId` 必须是启用中的叶子分类（即没有子分类的分类，例如「数码电子 / 手机」id 11），传入大类 id 会返回 422。`GET /api/listings?category=<slug>` 支持顶层大类 slug，会自动按分类子树筛选全部子类商品。

`PATCH /api/listings/[id]` 支持 `action` 取值 `publish`（草稿上架）、`delist`（下架）、`restore`（恢复）与 `delete_draft`（删除草稿）；不带 `action` 时按完整表单编辑。商品详情页 `/listings/[id]` 由 Server Component 直接查询数据库并渲染，登录用户访问时记录浏览；收藏状态也由详情页数据提供。

## 收藏与浏览

收藏通过 `POST /api/listings/[id]/favorite` 切换；收藏列表、最近浏览与是否已收藏状态由页面 Server Components 直接读取数据库渲染。

## 校园圈

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| GET | `/api/community/posts` | 公开 | 瀑布流与筛选；查询参数 `tab=discover\|following`、`category`、`q`、`cursor`、`limit`（默认 12，最大 24）；返回 `{ items, nextCursor, hasMore }` | — |
| POST | `/api/community/posts` | 登录 | 发布笔记；每用户 10 分钟最多 8 条；敏感词命中返回 422 | `{ title, content, category, campusArea, listingId?, images: [{ url, width, height }] }` |
| GET | `/api/community/posts/[id]` | 公开 | 笔记详情、图片、作者、关联闲置、当前用户点赞/收藏/关注状态；已隐藏或删除返回 404 | — |
| PATCH | `/api/community/posts/[id]` | 作者 | 编辑笔记，字段同发布；已隐藏笔记暂不可编辑 | 同 POST |
| DELETE | `/api/community/posts/[id]` | 作者/管理员 | 删除笔记，级联删除图片、点赞、收藏与评论 | — |
| POST / DELETE | `/api/community/posts/[id]/like` | 登录 | 点赞 / 取消点赞；幂等，返回 `{ liked, likeCount }` | — |
| POST / DELETE | `/api/community/posts/[id]/favorite` | 登录 | 收藏 / 取消收藏；幂等，返回 `{ favorited, favoriteCount }` | — |
| GET | `/api/community/posts/[id]/comments` | 公开 | 返回可见评论列表与当前用户的 `canDelete` 标记 | — |
| POST | `/api/community/posts/[id]/comments` | 登录 | 发表评论；每用户每分钟最多 20 条；敏感词返回 422，通知笔记作者 | `{ content }`（1–300 字） |
| DELETE | `/api/community/comments/[id]` | 评论作者/笔记作者/管理员 | 软删除评论并减少评论计数 | — |
| GET | `/api/community/users/[id]` | 公开 | 用户主页资料、笔记数、关注/粉丝数与笔记卡片列表 | — |
| POST / DELETE | `/api/community/users/[id]/follow` | 登录 | 关注 / 取消关注；禁止关注自己；返回 `{ following, followerCount }` | — |

`postInputSchema` 关键约束：`title` 2–30 字、`content` 10–1000 字、`category` 取 `study / work / daily / social / market`、`campusArea` 必填、`images` 1–6 张且地址仅允许 `/api/files/` 或 `/demo/` 站内路径。只有 `category=market` 可携带 `listingId`，且关联商品必须属于当前用户并处于 `active` 状态。游标为 `createdAt毫秒:postId`，由 `@campus/shared` 的 `encodePostCursor` / `decodePostCursor` 校验，非法游标将被忽略并按第一页返回。

## 聊天

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/conversations` | 已认证 | 获取或创建针对某商品的会话 | `{ listingId }` |
| GET | `/api/conversations/[id]/messages` | 会话参与者 | 读取消息，含商品摘要与未读信息 | — |
| POST | `/api/conversations/[id]/messages` | 会话参与者 | 发送文本或图片消息；文本命中敏感词自动打码，返回 `masked` | `{ type: "text" \| "image", content?, imageUrl? }` |
| POST | `/api/conversations/[id]/read` | 会话参与者 | 标记当前用户已读 | — |

消息发送成功后会由 Web 端调用实时服务 `/internal/emit` 推送到会话房间；Socket.IO 连接不可用时页面每 6 秒轮询一次接口。

## 交易订单（面交预约与余额直购）

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| GET | `/api/orders` | 登录 | 当前用户作为买家或卖家的交易订单列表（含 `paymentMode`、`paidCents`、`paidAt`）；查询前惰性回收超时面交订单 | — |
| POST | `/api/orders` | 已认证 | 申请面交；同一商品并发仅 1 个成功 | `{ listingId, meetupAt, meetupSpot, note? }` |
| POST | `/api/orders/purchase` | 已认证、未封禁 | 余额支付扣除买家余额，商品锁定为已卖出，创建 `balance_pending` 订单。卖家尚未到账。同一用户 10 分钟最多 20 次 | `{ listingId, note? }`（`note` 选填，最多 200 字） |
| POST | `/api/orders/[id]/confirm` | 卖家 | 确认面交订单，或将余额订单从 `balance_pending` 转为 `frozen` | — |
| POST | `/api/orders/[id]/reject` | 卖家 | 拒绝待确认申请，订单取消、商品恢复在售 | — |
| POST | `/api/orders/[id]/cancel` | 买卖双方 | 取消待确认或待面交订单（`paid` 待收货订单不可取消） | `{ reason? }` |
| POST | `/api/orders/[id]/complete` | 卖家 | 输入买家出示的交接码完成面交，商品置为已售 | `{ code }` |
| POST | `/api/orders/[id]/receive` | 买家 | 确认收货。将 `frozen` 订单实付金额结算给卖家，旧 `paid` 订单只完成交易，卖家信用分 +1 | — |
| POST | `/api/orders/[id]/refund` | 买卖双方或客服 | 按当前状态和操作者校验退款动作 | `{ action, reason?, requestedAt? }` |
| POST | `/api/orders/[id]/review` | 买卖双方 | 完成后评价，每方一次（面交与余额直购订单通用） | `{ rating: 1-5, content? }` |

`meetupAt` 需晚于当前时间至少 10 分钟且在 14 天以内。新余额订单依次进入 `balance_pending → frozen → completed`。订单 DTO 仅在面交订单 `status=confirmed` 且请求者为买家时包含 `handoverCode`；余额直购订单任何阶段与卖家接口均不返回明文交接码。`priceCents` 对有实付金额的订单取 `paidCents`。余额直购接口错误码：余额不足返回 402 并提示差额，自己购买、已售出、已被预约、已有进行中订单或重复购买返回 409。

`POST /api/orders/purchase` 成功返回 `{ id, status: "paid", priceCents, conversationId }`；`POST /api/orders/[id]/receive` 成功返回 `{ id, status: "completed" }`。支付成功后商品立即 `sold` 并从逛闲置检索中移除，双方通过站内会话协商线下交付，买家确认收货后交易完成并可互评。

## 举报与通知

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/reports` | 登录 | 举报商品/用户/消息/笔记/评论，返回新举报 `id`；不能举报自己的笔记或评论 | `{ targetType: "listing" \| "user" \| "message" \| "post" \| "comment", targetId, reason, detail? }` |
| POST | `/api/notifications/[id]/read` | 登录 | 标记单条通知已读 | — |
| POST | `/api/notifications/read-all` | 登录 | 全部通知已读 | — |

举报原因：`prohibited`（违禁）、`fake`（虚假）、`harassment`（骚扰）、`spam`（垃圾广告）、`other`。

## 管理后台（均需管理员）

| 方法 | 路径 | 说明 | 请求体 |
| --- | --- | --- | --- |
| GET | `/api/admin/verifications` | 认证申请列表；`?status=pending` 过滤待审核 | — |
| POST | `/api/admin/verifications/[id]` | 审核认证 | `{ action: "approve" \| "reject", note? }` |
| POST | `/api/admin/listings/[id]` | 下架或恢复商品 | `{ action: "remove" \| "restore", note? }` |
| POST | `/api/admin/community/[id]` | 隐藏或恢复校园圈笔记，写入审计日志并通知作者 | `{ action: "hide" \| "restore", note? }` |
| DELETE | `/api/admin/community/[id]` | 彻底删除笔记，写入审计日志 | — |
| POST | `/api/admin/reports/[id]` | 处理举报；`takedown` 对商品下架、对笔记/评论隐藏，`ban` 封禁相关作者并隐藏其全部笔记 | `{ action: "dismiss" \| "takedown" \| "ban", note? }` |
| POST | `/api/admin/users/[id]` | 封禁或解封用户 | `{ action: "ban" \| "unban", note? }` |
| POST | `/api/admin/categories` | 新增分类或子分类 | `{ name, icon?, color?, parentId? }`；`parentId` 为 `null` 时创建大类，传入大类 id 时创建子分类并继承图标与颜色，按同级计算排序 |
| PATCH | `/api/admin/categories/[id]` | 启用/停用分类 | `{ isActive: boolean }` |
| POST | `/api/admin/announcements` | 发布公告 | `{ title, content }` |
| DELETE | `/api/admin/announcements/[id]` | 删除公告 | — |
| POST | `/api/admin/sensitive-words` | 新增敏感词 | `{ word }` |
| DELETE | `/api/admin/sensitive-words/[id]` | 删除敏感词 | — |

管理操作成功后会写入 `audit_logs`；对已结案举报再次处理返回 409。举报 `post` 或 `comment` 时，`takedown` 分别将笔记状态置为 `hidden`、评论状态置为 `hidden` 并同步减少计数；被封禁用户的全部已发布笔记会一并隐藏。

## AI 发布助手与识图写作

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/ai/listing-assistant` | 登录（发布页需已认证） | 调用智谱开放平台语言模型生成/优化商品描述或估算价格；同一用户 10 分钟最多 30 次 | `{ action, title?, description?, categoryName?, condition?, priceYuan?, originalPriceYuan?, campusArea?, extraPrompt? }` |
| POST | `/api/ai/image-writer` | 登录 | 先调用视觉模型识图，再由语言模型写成闲置文案或校园圈笔记；同一用户 10 分钟最多 15 次 | `{ mode, imageUrls, title?, description?, categoryName?, condition?, priceYuan?, originalPriceYuan?, campusArea?, extraPrompt? }` |
| POST | `/api/ai/search-advisor` | 登录或游客（登录按用户、游客按 IP） | AI 选品助手：根据自然语言身份与目标推荐品类、搜索词和最多 8 件在售商品；同一主体 10 分钟最多 12 次，相同 query 缓存 10 分钟，模型失败时由本地规则兜底 | `{ query }`（2–120 字） |

- `action` 取值：`generate`（写描述）、`optimize`（优化已有描述，要求描述至少 10 字）、`estimate`（估价）。
- 写描述/优化描述返回 `{ action, description }`；估价返回 `{ action, minPrice, maxPrice, suggestedPrice, reason }`，价格均为人民币整数元且 `suggestedPrice` 落在区间内。
- `mode` 取 `listing`（闲置文案）或 `post`（校园圈笔记）；`imageUrls` 为 1–4 张站内图片（`/api/files/...` 或 `/demo/...`），服务端用 sharp 压缩到最长边 1024px 的 JPEG 后发送给视觉模型。
  - `listing` 返回 `{ mode, title, description, categoryId, categoryName, condition, conditionNote, visionSummary, ... }`；标题 4–60 字，描述 160–240 字，分类 id 必须是数据库启用中的叶子分类，成色为 `new / like_new / good / fair`；不写“无划痕”“无磨损”等仅凭图片无法确认的绝对保证。模型字段返回给调用方但不展示在页面上。
  - `post` 返回 `{ mode, title, content, category, categoryLabel, topics, visionSummary, ... }`；标题 8–30 字，正文 220–380 字、2–4 段，分类为 `study / work / daily / social / market`，学习、图书馆自习、备考与课程攻略优先 `study`。模型字段仅供排查，前端不展示。

`POST /api/ai/search-advisor` 返回 `{ summary, recommendations, categoryLinks: [{ name, slug, href }], suggestedQueries: [{ label, href }], items, moreHref }`；其中 `items` 为 8 条商品卡片数据（最多 4 个子类/关键词并行查询后合并去重）。示例：`{"query":"我是大三计算机专业的，准备考研"}`。

- 服务端从根 `.env` 读取 `ZHIPU_API_KEY`、`ZHIPU_BASE_URL`（默认 `https://open.bigmodel.cn/api/paas/v4`）、`ZHIPU_MODEL`、`ZHIPU_VISION_MODEL` 与 `ZHIPU_VISION_FALLBACK_MODEL`；API Key 不会下发到浏览器。
- 上游限流或 5xx 会自动退避重试：语言模型最多 5 次尝试（间隔 1.8 / 3.5 / 6 / 9 秒），视觉模型主模型最多 4 次（间隔 2.5 / 4 / 6 秒）；主视觉模型因容量、超时或网络失败不可用时，会尝试回退模型并在响应中返回实际 `visionModel` 与 `visionFallbackUsed`。鉴权或参数错误不重试。未配置 Key 返回 503，上游繁忙返回 429，文本结果解析失败会重试一次后返回 502。

## 账户余额（余额直购与演示充提）

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| GET | `/api/wallet` | 登录 | 返回当前用户可用余额与最近 30 条余额流水 | — |
| POST | `/api/wallet/recharge` | 登录，未封禁 | 演示充值：事务内锁定用户行、累加 `users.balance_cents` 并写入 `recharge` 正数流水；同一用户 10 分钟最多 20 次 | `{ amountYuan }`（1–5000 元，最多两位小数） |
| POST | `/api/wallet/withdraw` | 登录，未封禁 | 演示提现：事务内锁定用户行、校验可用余额后扣减并写入 `withdraw` 负数流水；同一用户 10 分钟最多 20 次 | `{ amountYuan }`（1–5000 元，最多两位小数） |

`GET /api/wallet` 返回 `{ balanceCents, transactions: [{ id, orderId, type, amountCents, balanceAfterCents, description, createdAt }] }`。充值与提现成功返回 `{ balanceCents, transaction }`，提现超过可用余额返回 422「可用余额不足，无法提现」。

余额流水类型：`recharge`（演示充值，正数）、`gift`（平台赠送，正数）、`payment`（余额购买扣款，负数）、`refund`（退款）、`adjust`（调整）、`income`（售出闲置货款，正数）、`withdraw`（演示提现，负数）。余额直购产生的扣款、入账与流水均为真实落库；充值与提现仅作演示，不接入真实支付渠道或银行卡，不产生真实扣款或打款。新订单按下列规则退款。

## 实时服务内部接口

实时服务（默认端口 `4001`）不属于业务 REST API，但提供两个 HTTP 端点：

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| GET | `/health` | 无 | 返回 `{ ok: true, service: "campus-realtime" }` |
| POST | `/internal/emit` | `x-internal-secret` 头 | 向指定房间广播事件：`{ room, event, payload }`，房间格式 `user:<userId>` |

## 典型错误示例

```json
{ "ok": false, "error": "这件物品刚刚被其他同学预约了，看看别的吧" }
```

```json
{ "ok": false, "error": "操作过于频繁，请稍后再试" }
```

```json
{ "ok": false, "error": "你还没有完成校园认证，暂时不能发布闲置" }
```
### 余额订单退款

- 卖家确认前买家提交 `refund`，直接全额退回。卖家确认后买家使用 `request` 并提供原因，进入 `refund_pending`。
- 其余动作传入原订单的 `refundRequestedAt` 作为 `requestedAt`，用于拒绝过期申请。卖家使用 `approve` 或 `decline`，拒绝必须附理由。买家使用 `withdraw` 撤回。拒绝后卖家仍可同意。
- 买家在卖家拒绝或申请满 48 小时后可用 `escalate` 进入 `disputed`。非交易参与方管理员附理由提交 `resolve_refund` 或 `resolve_resume`。前者全额退款，后者恢复待收货。
- 最终退款为 `refunded`。协商与仲裁期间不得确认收货。已完成和旧版已结算订单不支持上述动作。
