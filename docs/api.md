# REST 接口说明

所有接口位于 `apps/web/src/app/api` 下。响应统一为 JSON：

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

`PATCH /api/listings/[id]` 支持 `action` 取值 `publish`（草稿上架）、`delist`（下架）、`restore`（恢复）与 `delete_draft`（删除草稿）；不带 `action` 时按完整表单编辑。商品详情页 `/listings/[id]` 由 Server Component 直接查询数据库并渲染，登录用户访问时记录浏览；收藏状态也由详情页数据提供。

## 收藏与浏览

收藏通过 `POST /api/listings/[id]/favorite` 切换；收藏列表、最近浏览与是否已收藏状态由页面 Server Components 直接读取数据库渲染。

## 聊天

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/conversations` | 已认证 | 获取或创建针对某商品的会话 | `{ listingId }` |
| GET | `/api/conversations/[id]/messages` | 会话参与者 | 读取消息，含商品摘要与未读信息 | — |
| POST | `/api/conversations/[id]/messages` | 会话参与者 | 发送文本或图片消息；文本命中敏感词自动打码，返回 `masked` | `{ type: "text" \| "image", content?, imageUrl? }` |
| POST | `/api/conversations/[id]/read` | 会话参与者 | 标记当前用户已读 | — |

消息发送成功后会由 Web 端调用实时服务 `/internal/emit` 推送到会话房间；Socket.IO 连接不可用时页面每 6 秒轮询一次接口。

## 面交订单

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| GET | `/api/orders` | 登录 | 当前用户作为买家或卖家的订单列表；查询前惰性回收超时订单 | — |
| POST | `/api/orders` | 已认证 | 申请面交；同一商品并发仅 1 个成功 | `{ listingId, meetupAt, meetupSpot, note? }` |
| POST | `/api/orders/[id]/confirm` | 卖家 | 确认订单并生成交接码 | — |
| POST | `/api/orders/[id]/reject` | 卖家 | 拒绝待确认申请，订单取消、商品恢复在售 | — |
| POST | `/api/orders/[id]/cancel` | 买卖双方 | 取消待确认或待面交订单 | `{ reason? }` |
| POST | `/api/orders/[id]/complete` | 卖家 | 输入买家出示的交接码完成交易，商品置为已售 | `{ code }` |
| POST | `/api/orders/[id]/review` | 买卖双方 | 完成后评价，每方一次 | `{ rating: 1-5, content? }` |

`meetupAt` 需晚于当前时间至少 10 分钟且在 14 天以内。订单 DTO 仅在 `status=confirmed` 且请求者为买家时包含 `handoverCode`；卖家接口始终不返回明文。`GET /api/orders` 返回的订单包含对方信息、商品摘要、时间线状态与交接码可见性控制结果。

## 举报与通知

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/reports` | 登录 | 举报商品/用户/消息，返回新举报 `id` | `{ targetType, targetId, reason, detail? }` |
| POST | `/api/notifications/[id]/read` | 登录 | 标记单条通知已读 | — |
| POST | `/api/notifications/read-all` | 登录 | 全部通知已读 | — |

举报原因：`prohibited`（违禁）、`fake`（虚假）、`harassment`（骚扰）、`spam`（垃圾广告）、`other`。

## 管理后台（均需管理员）

| 方法 | 路径 | 说明 | 请求体 |
| --- | --- | --- | --- |
| GET | `/api/admin/verifications` | 认证申请列表；`?status=pending` 过滤待审核 | — |
| POST | `/api/admin/verifications/[id]` | 审核认证 | `{ action: "approve" \| "reject", note? }` |
| POST | `/api/admin/listings/[id]` | 下架或恢复商品 | `{ action: "remove" \| "restore", note? }` |
| POST | `/api/admin/reports/[id]` | 处理举报 | `{ action: "dismiss" \| "takedown" \| "ban", note? }` |
| POST | `/api/admin/users/[id]` | 封禁或解封用户 | `{ action: "ban" \| "unban", note? }` |
| POST | `/api/admin/categories` | 新增分类 | `{ name, icon?, color? }` |
| PATCH | `/api/admin/categories/[id]` | 启用/停用分类 | `{ isActive: boolean }` |
| POST | `/api/admin/announcements` | 发布公告 | `{ title, content }` |
| DELETE | `/api/admin/announcements/[id]` | 删除公告 | — |
| POST | `/api/admin/sensitive-words` | 新增敏感词 | `{ word }` |
| DELETE | `/api/admin/sensitive-words/[id]` | 删除敏感词 | — |

管理操作成功后会写入 `audit_logs`；对已结案举报再次处理返回 409。

## AI 发布助手

| 方法 | 路径 | 权限 | 说明 | 请求体 |
| --- | --- | --- | --- | --- |
| POST | `/api/ai/listing-assistant` | 登录（发布页需已认证） | 调用智谱 `GLM-4.7-Flash` 生成/优化商品描述或估算价格；同一用户 10 分钟最多 30 次 | `{ action, title?, description?, categoryName?, condition?, priceYuan?, originalPriceYuan?, campusArea?, extraPrompt? }` |

- `action` 取值：`generate`（写描述）、`optimize`（优化已有描述，要求描述至少 10 字）、`estimate`（估价）。
- 写描述/优化描述返回 `{ action, description }`；估价返回 `{ action, minPrice, maxPrice, suggestedPrice, reason }`，价格均为人民币整数元且 `suggestedPrice` 落在区间内。
- 服务端从根 `.env` 读取 `ZHIPU_API_KEY`、`ZHIPU_BASE_URL`（默认 `https://open.bigmodel.cn/api/paas/v4`）与 `ZHIPU_MODEL`（默认 `glm-4.7-flash`）；API Key 不会下发到浏览器。
- 上游限流或 5xx 会自动重试最多 3 次；未配置 Key 返回 503，上游繁忙返回 429，返回格式异常返回 502。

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