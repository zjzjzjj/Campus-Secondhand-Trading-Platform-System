# 系统架构说明

## 1. 总体结构

项目使用 pnpm workspace 单仓库，保持一份业务代码、两个运行进程：Next.js Web 应用负责页面渲染与写入接口，独立 Socket.IO 进程负责实时消息广播。两者共享 MySQL 数据层，通过内部密钥保护的 `/internal/emit` 接口协作，可选 Redis Adapter 支持实时服务横向扩展。

```mermaid
flowchart LR
  U[浏览器 桌面 / 平板 / 手机] -->|HTTPS / HTTP| C[Caddy 反向代理]
  C --> W[Next.js Web :3000]
  C --> R[Socket.IO Realtime :4001]
  U -.->|Socket.IO 直连或经代理| R
  W -->|Drizzle ORM / 事务| DB[(MySQL 8)]
  R -->|会话校验| DB
  W -->|上传转码 WebP| S[(本地磁盘 / MinIO S3)]
  W -->|站内事件 /internal/emit| R
  R <-.->|可选 Adapter| RD[(Redis)]
  W -->|演示模式验证码或 SMTP| M[邮件服务 / 演示接口]
```

### 各包职责

| 包 | 路径 | 职责 |
| --- | --- | --- |
| `@campus/web` | `apps/web` | App Router 页面、Server Components 数据读取、Route Handlers、认证、订单与后台逻辑、图片处理 |
| `@campus/realtime` | `apps/realtime` | Socket.IO 鉴权与房间管理、`/health`、`/internal/emit`、可选 Redis Adapter |
| `@campus/db` | `packages/db` | Drizzle schema、`0000_init.sql` 与 `0001_community.sql` 迁移、种子脚本、连接与环境加载 |
| `@campus/shared` | `packages/shared` | 交易订单状态机（面交与余额直购）、权限判断、Zod 输入模型、常量、价格与文本工具 |

## 2. 页面与路由

- **认证页**：`/login`、`/register`，左右分栏视觉，演示模式提供买家、卖家、管理员一键登录。
- **用户端**：`/` 首页（含「校园圈新鲜事」）、`/listings` 搜索列表、`/listings/[id]` 商品详情、`/sell` 发布、`/sell/[id]` 编辑、`/messages` 与会话页、`/orders` 交易订单（面交与余额直购）、`/me` 个人中心（闲置、收藏、认证、钱包）、`/notifications`、`/safety`。
- **校园圈**：`/community` 瀑布流发现页、`/community/[id]` 笔记详情、`/community/new` 发布笔记、`/community/[id]/edit` 编辑笔记、`/community/user/[id]` 同学主页（笔记与在售闲置）。
- **管理后台**：`/admin` 数据概览、`/admin/verifications`、`/admin/listings`、`/admin/community` 校园圈管理、`/admin/reports`、`/admin/users`、`/admin/taxonomy`（分类、公告、敏感词）。
- **接口**：集中在 `apps/web/src/app/api/**/route.ts`，共 44 个 Route Handler，详见 [api.md](api.md)。

读多写少页面使用 Server Components 直接查询数据库；写操作通过客户端组件调用 Route Handlers，统一返回 `{ ok, data }` 或 `{ ok: false, error }`。

## 3. 认证与会话

- **密码**：bcryptjs 哈希存储，登录时比对哈希。
- **会话**：随机 32 字节令牌写入 `HttpOnly`、`SameSite=Lax` Cookie `campus_session`，数据库 `sessions` 表保存令牌的 SHA-256 摘要、用户、过期时间与 UA/IP；生产且站点为 HTTPS 时自动加 `Secure`。
- **权限**：`requireUser`、`requireVerified`、`requireAdmin` 用于页面；`requireApiUser`、`requireApiAdmin` 用于接口，统一从数据库读取用户状态，被封禁用户立即失效。
- **校园认证**：用户提交学校、学号与备注，状态依次为 `unverified → pending → verified/rejected`；演示模式验证码由 `/api/auth/send-code` 返回并在注册页自动填入，也支持配置 SMTP 真实发送。
- **限流**：`lib/api.ts` 中的进程内滑动窗口，对验证码、登录等敏感接口按 `IP + 邮箱` 限制。多实例部署时应切换为 Redis。

## 4. 闲置发布与检索

- 图片经 `POST /api/upload` 上传，服务端校验文件头与大小后由 sharp 旋转、缩放（最长边 1600px）并转为 WebP，存储键为 `listings/YYYY/MM/<uuid>.webp`。`STORAGE_DRIVER=local` 写入本地 `.data/uploads`；`STORAGE_DRIVER=s3` 时通过 MinIO SDK 自动确保 Bucket 存在并写入对象存储。读取统一走 `/api/files/[...key]`，避免暴露物理路径。
- 发布时由 `@campus/shared` 的 `listingInputSchema` 做完整校验，并使用敏感词表拦截标题与描述；服务端进一步校验 `categoryId` 必须指向启用中的叶子分类，发布页以「大类 → 子分类」两级级联选择。
- **多级分类**：`categories.parentId` 自关联形成 6 个大类 + 36 个子类；`getCategorySubtreeIds` / `getCategoryPath` / `isLeafCategory` 等纯函数位于 `@campus/shared`。列表筛选传入大类 slug 时自动展开子树，面包屑、首页分类入口与后台分类树均按父子层级展示。
- 搜索基于 MySQL `ngram` 全文索引 `listings_fulltext_idx`，结合分类、成色、校区区域、价格区间过滤；全文结果不足或特殊关键词时使用 `LIKE` 兜底，确保中文短词也可检索。
- 浏览计数、收藏计数与最近浏览在用户打开详情或点击收藏时更新。
- **AI 选品助手**：`/listings` 顶部嵌入 `AiSearchAdvisor`，调用 `POST /api/ai/search-advisor`；`lib/ai-search.ts` 将用户自然语言需求交给语言模型解析为摘要、推荐方向、叶子分类 slug、关键词与搜索词，再按分类子树与关键词并行查询在售商品、合并去重最多 8 件；上游失败时由「考研 / 宿舍 / 运动 / 摄影 / 穿搭 / 兴趣」等本地规则兜底。

## 5. 交易订单状态机、余额支付与并发控制

```mermaid
stateDiagram-v2
  [*] --> pending_seller: 买家提交面交预约（商品 active → reserved）
  pending_seller --> confirmed: 卖家确认（生成交接码，仅买家可见）
  pending_seller --> cancelled: 卖家拒绝 / 买家取消
  pending_seller --> expired: 12 小时未确认
  confirmed --> completed: 卖家核验 6 位交接码（商品 → sold）
  confirmed --> cancelled: 任一方取消
  confirmed --> expired: 超过约定时间 + 24 小时未完成
  cancelled --> [*]: 商品恢复 active
  expired --> [*]: 商品恢复 active
  completed --> [*]: 双方可各评价一次，卖家信用 +1
  [*] --> paid: 买家余额直购（扣款并结算给卖家，商品 → sold）
  paid --> completed: 买家确认收货（卖家信用 +1）
  paid --> [*]: 不支持取消或退款
```

- 纯函数状态迁移规则位于 `packages/shared/src/state-machine.ts`，服务端 `lib/orders.ts` 强制校验所有迁移，前端不能直接指定状态。`meetup_orders` 通过 `paymentMode`（`meetup / balance`）区分面交预约与余额直购，两类订单共用订单列表、评价、信誉统计与聊天系统。`paid`（待收货）仅对余额直购有效；`paid → completed` 仅买家可执行；`paid` 不可取消。
- **并发预约与抢购**：`createMeetupOrder` 与 `purchaseListing` 均在事务内先对商品行执行 `SELECT ... FOR UPDATE`，检查商品状态为 `active` 且不存在冲突活跃订单（`pending_seller` / `confirmed` / `paid`）。实测面交预约 20 并发仅 1 个 201，其余 19 个 409；余额直购 10 并发仅 1 个 201，其余 9 个 409，且买家余额只扣一次、卖家只入账一次。
- **余额直购事务**：`purchaseListing` 先校验登录、封禁与校园认证，再锁商品行并校验非本人发布、在售且无进行中订单；随后按用户 ID 顺序锁定买家与卖家行，校验买家余额（不足返回 402 并提示差额），一次完成买家扣款（`payment` 负数流水）、卖家入账（`income` 正数流水）、创建 `paymentMode=balance` 的 `paid` 订单并记录 `paidCents` / `paidAt`、将商品置为 `sold` 并写入 `soldAt`，同时创建或复用会话写入系统消息；事务外发送通知与实时事件。
- **交接码与收货权限**：`meetup_orders.handoverCode` 只在卖家确认面交时生成（6 位数字）。订单 DTO 仅在面交订单为 `confirmed` 且请求者是买家时返回明文；余额直购订单任何阶段都不返回交接码。`receivePurchaseOrder` 仅允许买家对 `paymentMode=balance` 且 `status=paid` 的订单调用，完成后订单变为 `completed`、卖家信用分 +1，并发送通知与聊天系统消息。
- **超时回收**：`expireStaleOrders()` 在列表/详情/接口查询前惰性执行，将超时的待确认订单置为 `expired`，已确认订单超过 `max(now, meetupAt) + 24h` 置为 `expired`，并恢复商品为 `active`；余额直购订单自支付起 7 天过期但当前仅作展示字段，不自动取消/退款。
- **评价与信誉**：`reviews` 对 `(order_id, reviewer_id)` 建唯一约束，防止重复评价；`lib/reputation.ts` 通过订单卖家字段判断评价角色，分别汇总「作为卖家收到」与「作为买家收到」的平均分（保留 1 位小数）与评价数。商品卡片、详情、订单卡片、个人中心与用户主页均展示对应角色信誉分和最近评价。两类订单完成均对卖家执行 `LEAST(credit + 1, 120)` 信用分累加。
- **账户余额、充值与提现**：`users.balance_cents` 保存余额，`balance_transactions` 记录类型、金额、变动后余额与说明。`rechargeWallet` 与 `withdrawWallet` 在事务内对用户行 `SELECT ... FOR UPDATE`，分别校验金额上限或可用余额后增减余额并写入流水（`withdraw` 金额记为负数）。`/me/wallet` 提供余额卡、充值/提现卡片、快捷金额与最近 30 条流水。余额直购的扣款、入账与流水真实落库；充值、提现仅作演示，不接入真实支付渠道或银行卡，支付后的订单不提供取消或退款。

## 6. 实时聊天

- 客户端使用 `socket.io-client` 连接 `NEXT_PUBLIC_REALTIME_URL`，携带 `campus_session` Cookie；实时服务直接查询 `sessions` 与 `users` 校验会话和封禁状态，连接后加入 `user:<id>` 房间。
- 消息先由 Web 端 `POST /api/conversations/[id]/messages` 持久化并更新未读数，再通过内部 `/internal/emit` 推送到会话房间。发送前对文本消息执行敏感词自动打码，返回 `masked: true` 标记。
- 实时服务提供 `/health` 健康检查与受 `x-internal-secret` 保护的 `/internal/emit`。连接不可用时聊天页自动启用 6 秒轮询作为降级方案。
- 图片消息复用同一个上传接口，会话页以缩略图展示。
- 多实例部署时设置 `REDIS_URL` 启用 `@socket.io/redis-adapter`；失败时回退单进程内存模式。
- CORS 白名单由 `NEXT_PUBLIC_APP_URL`、本地 3000 端口与可选的 `REALTIME_ALLOWED_ORIGINS`（Docker 中为 `http://localhost:8080`）组成。

## 7. 内容治理与后台

- **举报**：支持举报商品、用户、消息、笔记与评论，原因枚举为 `prohibited / fake / harassment / spam / other`；同一举报人对同一目标存在待处理举报时返回 409。
- **管理员处置**：
  - 认证审核通过/驳回，写入通知与审计日志。
  - 商品下架/恢复，记录原因。
  - 举报驳回、下架商品/隐藏笔记/隐藏评论并结案、下架并封禁卖家/封禁作者；结案后不可重复处理。封禁用户时同时隐藏其全部已发布笔记。
  - 校园圈管理页支持隐藏、恢复与删除笔记，所有操作写入审计日志并通知被隐藏内容的作者。
  - 用户封禁/解封，被封禁用户登录与既有会话立即失效。
  - 分类管理：后台按大类分组展示子分类与启停操作；新增表单可选择「作为一级大类」或归属某个大类，服务端校验父级存在并继承其图标、颜色与同级排序。
- **审计日志**：所有管理员写操作写入 `audit_logs`，后台概览展示最近操作记录。

## 8. 校园圈内容社区

- **数据模型**：新增 `posts`、`post_images`、`post_likes`、`post_favorites`、`post_comments`、`user_follows` 六张表；`posts.category` 为 `study / work / daily / social / market`，`status` 为 `published / hidden`；`post_images` 保存图片宽高用于瀑布流按原始比例占位，避免加载时跳动。
- **动态流与分页**：
  - `/community` 由 Server Component 读取首屏参数并直接查询第一页，`CommunityFeed` 客户端组件使用 `IntersectionObserver` 滚动加载后续分页。
  - 游标编码为 `createdAt毫秒:postId`（`@campus/shared` 的 `encodePostCursor` / `decodePostCursor`），查询条件为 `created_at < cursorTime OR (created_at = cursorTime AND id < cursorId)`，按 `created_at DESC, id DESC` 排序，避免翻页重复。
  - 支持 `tab=discover|following`、`category`、`q` 组合筛选；关注流通过 `user_follows` 子查询只展示已关注作者且状态正常的笔记；未登录访客的关注流返回空列表。
  - 每页最多 24 条、默认 12 条；批量查询图片、当前用户点赞/收藏集合与关联闲置摘要，避免 N+1。
- **瀑布流卡片与详情**：
  - 发现页使用 CSS multi-column 瀑布流：移动端 2 列、平板 3 列、桌面 4 列，卡片 `break-inside-avoid` 并依据图片宽高设置 `aspect-ratio`。
  - 笔记详情桌面端左图右文、移动端上图下文；`PostGallery` 支持触摸横向滑动、按钮切换、指示点与计数；关联闲置卡片展示价格与状态并链接 `/listings/[id]`。
  - 页面上方工具栏与移动端底栏同步入口：移动端底栏为 首页 / 校园圈 / ＋ / 消息 / 我的，在 `/community` 下中央按钮进入发布笔记，其余路径进入发布闲置；桌面导航与页脚增加校园圈入口。
- **发布与编辑**：
  - 图片复用 `POST /api/upload`（服务端转 WebP），前端读取原图宽高后随笔记提交 1–6 张图片与宽高；支持移除与设为封面。
  - `postInputSchema` 校验标题 2–30 字、正文 10–1000 字、分类、校区、图片数量与 URL；服务端仅接受 `/api/files/` 与 `/demo/` 站内图片地址。
  - 只有「闲置」分类可以关联商品，且关联商品必须属于当前用户并处于 `active` 状态；`posts.listing_id` 外键在商品删除时 `SET NULL`。
  - 发布与编辑均接入敏感词拦截；发布限流为每用户 10 分钟 8 条笔记。
  - 闲置详情页给卖家提供「分享到校园圈」入口，携带 `listingId` 预填标题、封面与关联商品。
- **互动一致性**：
  - 点赞、收藏在事务中先对 `posts` 对应行 `SELECT ... FOR UPDATE`，再检查联合主键是否存在并更新计数；重复点赞/取消与重复收藏/取消保持幂等。
  - 评论支持发表与软删除（`status=hidden`），评论数在同一事务中增减；`post_comments` 首版为一级评论。
  - 关注使用 `(follower_id, following_id)` 联合主键防重，禁止关注自己；关注流实时读取关系表。
  - 通知新增 `post_like`、`post_comment`、`follow` 三类，仅对非本人操作发送；通知图标与链接在通知中心统一渲染。
- **治理与权限**：
  - 未登录访客可浏览发现页、详情、评论与用户主页；发布、编辑、删除、点赞、收藏、评论、关注、举报需要登录，401 时前端跳转登录页并携带 `next` 返回路径。
  - 笔记仅作者可编辑；删除允许作者或管理员；评论允许评论作者、笔记作者或管理员删除/隐藏。
  - 笔记与评论举报进入统一 `reports` 表（`target_type` 扩展 `post`、`comment`），管理员举报页可查看内容摘要并执行隐藏并结案、封禁作者或驳回；被隐藏内容立即从公开流与详情中消失。
- **演示素材**：校园圈 16 张场景图片位于 `apps/web/public/demo/community`，压缩为 WebP 并记录在 `apps/web/public/demo/real/CREDITS.md` 的校园圈章节；17 条种子笔记覆盖学习、工作、日常、交友与闲置分类，含 27 条评论、点赞收藏与关注关系。

## 9. 视觉与动效系统

- **背景氛围**：根布局渲染 `AmbientBackground`，以四个低饱和径向渐变光斑（青柠、薄荷、蜜桃、淡紫）做缓慢位移动画，固定铺在内容下方；`body` 设置 `isolation: isolate` 保证负层级背景不遮挡交互。
- **设计令牌与动效**：`globals.css` 定义 `prism-pan`（渐变流动）、`aurora-breathe`（Hero 极光呼吸）、`hero-float`（悬浮卡片）、`twinkle-soft`（星点闪烁）、`loading-slide`（AI 生成进度条）与 `heart-pop`（点赞心跳）等关键帧，并提供 `.btn-shine` 扫光按钮、`.media-shine` 图片扫光、`.text-gradient-prism` / `.text-gradient-ink` 动态渐变文字和 `.section-chip` 胶囊标签。`prefers-reduced-motion: reduce` 下所有动画与过渡时长降至 0.01ms。
- **导航与交互**：`SiteHeader` 顶边加入流动渐变线，桌面导航由客户端 `SiteNav` 根据 `usePathname()` 高亮当前栏目；移动端 `MobileNav` 增加顶部渐变线、渐变发布按钮与当前栏目指示点。
- **首页与卡片**：首页 Hero 使用 `hero-mesh` 多层极光、动态渐变标题、玻璃搜索框、悬浮商品卡片与右侧 conic 光晕；分类卡、闲置卡与校园圈笔记卡在悬停时上浮并触发图片扫光、边框高亮与阴影加深；校园圈笔记点赞增加心跳动画。
- **AI 面板**：闲置发布 `AiListingAssistant` 与校园圈 `PostAiWriter` 增加极光内衬、顶边高光、渐变 CTA 与生成中的流动进度条，结果卡片以 `fade-up` 浮现。
- **无障碍与降级**：所有动效均为装饰性，不改变 DOM 顺序与信息层级；渐变文字保留完整文本内容，导航当前页带 `aria-current="page"`，装饰元素统一 `aria-hidden`。

## 10. AI 助手：发布文案、识图写作与选品推荐

- **统一调用层**：`apps/web/src/lib/zhipu.ts` 封装智谱 Chat Completions 接口，请求体固定携带 `thinking: { type: "disabled" }` 以降低延迟；`callZhipuModel` 对 429 / 5xx / 1305 与超时进行指数式退避重试，并把鉴权、限流、超时、网络、响应格式错误转换为 `AppError`；`extractZhipuJson` 兼容模型输出被代码块包裹的情况。
- **文本与视觉分工**：语言模型通过 `ZHIPU_MODEL` 配置，用于写描述、优化描述、估价、识图写作第二阶段文案与 AI 选品解析；视觉模型通过 `ZHIPU_VISION_MODEL`（及可选回退 `ZHIPU_VISION_FALLBACK_MODEL`）配置，在 `callVisionWithFallback` 中负责识图并使用重试/回退策略。接口响应保留模型字段用于服务端排查，**页面不展示任何模型型号**。
- **识图写作两阶段管线**：`POST /api/ai/image-writer` 先校验登录、封禁状态与频率限制（每用户 10 分钟 15 次），再读取图片：`/api/files/...` 走 `readStoredFile`，`/demo/...` 读取 `apps/web/public/demo`，统一用 sharp 缩至最长边 1024px、JPEG q82 后转为 data URL。第一阶段视觉模型只输出“图片中可见事实”的结构化 JSON（主体、外观、配件、背景、文字等），第二阶段把事实 JSON、用户补充信息与当前表单字段交给语言模型写成严格 JSON。
  - `listing` 模式输出标题（4–60 字）、描述（160–240 字）、**叶子分类** id（服务端只向模型提供 36 个子分类路径，并校验为启用叶子分类）、成色枚举与成色提醒；提示词要求只描述可见外观，不写“无划痕”“无磨损”等无法仅凭图片确认的绝对保证，并在页面提示按实物核对。
  - `post` 模式输出标题（8–30 字）、正文（220–380 字、2–4 段、自然段间 `\n\n`）、分类与 2–5 个话题标签；学习、图书馆自习、备考复习与课程攻略优先归类 `study`，非 `market` 分类不允许硬广。文本结果解析失败会对同一请求重试一次，仍失败返回 502。
- **AI 选品助手**：`POST /api/ai/search-advisor` 对登录用户按 userId、游客按 IP 限流（10 分钟 12 次），同 query 缓存 10 分钟；语言模型从 36 个叶子分类路径中选择 1–4 个相关分类并给出关键词与搜索词，`buildAdvisorResult` 按分类与关键词并行查询在售商品、合并去重最多 8 件；模型失败时使用本地规则意图（例如「大三 + 计算机 + 考研」映射考研资料、公共课教材、专业课教材与学习数码）。`AiSearchAdvisor` 组件渲染摘要、推荐方向、分类/搜索跳转与商品卡片，并在首页 Hero 提供入口。
- **前端交互**：`AiListingAssistant` 在闲置发布页新增“图片识图写作”区块，`PostAiWriter` 在校园圈发布页位于图片卡片与正文卡片之间；按钮在无图时禁用并提示。生成成功后，如果标题与正文/描述均为空则自动回填标题、描述、叶子分类与成色（发布页同步切换大类），社区还会清空非闲置分类的关联商品；已有内容时展示结果卡片与“采用生成内容 / 重新生成”，不覆盖用户输入。结果卡只展示分类/成色标签、话题标签与通用提示，不显示模型型号；错误通过 `role="alert"` 展示。
- **相关环境变量**：`ZHIPU_API_KEY`、`ZHIPU_BASE_URL`、`ZHIPU_MODEL`、`ZHIPU_VISION_MODEL`、`ZHIPU_VISION_FALLBACK_MODEL`。密钥仅保存在本地 `.env` 或部署环境变量中，示例见 `.env.example` 与 `docker-compose.yml`。

## 11. 存储与环境变量

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | MySQL 连接串；本地使用 `allowPublicKeyRetrieval=true` 兼容 MySQL 8 默认认证插件 |
| `SESSION_SECRET` | 会话签名/扩展预留密钥（至少 32 字符） |
| `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_REALTIME_URL` | 浏览器访问的站点与实时服务地址，构建时写入前端 |
| `NEXT_PUBLIC_DEMO_MODE` | 不为 `false` 时展示演示账号、返回演示验证码 |
| `REALTIME_URL` / `REALTIME_INTERNAL_SECRET` / `REALTIME_ALLOWED_ORIGINS` | Web 调用实时服务的内部地址、密钥与额外允许的来源 |
| `REDIS_URL` | 可选，启用 Socket.IO Redis Adapter |
| `STORAGE_DRIVER` / `LOCAL_UPLOAD_DIR` / `S3_*` | 上传存储驱动与参数 |
| `SMTP_*` | 可选，配置后真实发送验证码邮件 |
| `ZHIPU_API_KEY` / `ZHIPU_BASE_URL` / `ZHIPU_MODEL` | 智谱 API 密钥、接口地址与语言模型（由环境变量配置） |
| `ZHIPU_VISION_MODEL` / `ZHIPU_VISION_FALLBACK_MODEL` | 识图主视觉模型与可选回退视觉模型（由环境变量配置） |

Web 与 Realtime 启动时通过 `loadRootEnv()` 从 `process.cwd()` 向上查找仓库根目录并加载根 `.env`，容器环境直接使用注入的环境变量。

## 12. 与原计划的实现差异

为在有限时间内交付可运行、可测试的完整闭环，部分实现相对计划做了等价或更轻量的调整：

| 计划内容 | 实际实现 | 原因 |
| --- | --- | --- |
| Auth.js Credentials | 自研数据库会话 + Cookie | 不引入额外适配依赖，便于演示与管理，会话逻辑可测试 |
| Argon2id | bcryptjs | 纯 JS 实现跨平台稳定，避免原生编译问题 |
| 预签名直传对象存储 | Web 服务端接收上传并转 WebP 后写入本地/S3 | 简化权限与校验链路，上传体量适合校园场景 |
| `accounts` / `moderation_actions` 表 | 无 `accounts`；管理员操作统一写入 `audit_logs` | 自研会话无需 OAuth 账户表，审计表合并 |
| 认证审核证明材料上传 | 学号、学校与备注文本审核 | 避免收集敏感证件图片，降低隐私风险 |
| MySQL 8.4 | 本地验证使用 MySQL 8.0.42；Docker 使用 8.4 | 本机环境限制；两者均兼容 ngram 全文索引 |
| `docker compose up` 实机验证 | 已提供 Compose/Dockerfile/Caddy/CI，本机无 Docker 未实际执行 | 运行环境无 Docker，已通过无数据库构建与本地进程同构验证 |
| 校园圈推荐算法 | 发现流按发布时间倒序，关注流按关注关系过滤 | 首版优先保证分页稳定与实现可解释，不引入离线推荐 |
| 评论楼中楼与 @ 提醒 | 一级评论 + 敏感词拦截 + 通知作者 | 控制范围与治理复杂度，保留后续扩展空间 |