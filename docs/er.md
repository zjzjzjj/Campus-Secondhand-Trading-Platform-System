# 数据模型与 ER 图

数据库共 24 张表，使用 MySQL 8、InnoDB、`utf8mb4` 字符集。迁移文件位于 `packages/db/drizzle/0000_init.sql`（首版 18 张表，并在末尾追加了 `listings` 的 ngram 全文索引 `listings_fulltext_idx`）、`0001_community.sql`（校园圈 6 张表与 `reports.target_type` 扩展）、`0002_catalog_wallet.sql`（多级分类与余额）与 `0003_balance_purchase.sql`（余额直购订单字段、待收货状态与流水类型扩展）。

## ER 图

```mermaid
erDiagram
  users ||--o{ sessions : "拥有"
  users ||--o{ campus_verifications : "提交"
  users ||--o{ listings : "发布(seller_id)"
  users ||--o{ favorites : "收藏"
  users ||--o{ recent_views : "浏览"
  users ||--o{ conversations : "买家/卖家"
  users ||--o{ messages : "发送"
  users ||--o{ meetup_orders : "买家/卖家"
  users ||--o{ reviews : "评价(reviewer)"
  users ||--o{ reports : "举报(reporter)"
  users ||--o{ notifications : "接收"
  users ||--o{ audit_logs : "管理员操作"
  users ||--o{ balance_transactions : "余额流水"

  categories ||--o{ categories : "父子分类(parent_id)"
  categories ||--o{ listings : "归类"
  listings ||--o{ listing_images : "图片"
  listings ||--o{ favorites : "被收藏"
  listings ||--o{ recent_views : "被浏览"
  listings ||--o{ conversations : "关联商品"
  listings ||--o{ meetup_orders : "面交"
  listings ||--o{ reports : "被举报(polymorphic)"
  conversations ||--o{ messages : "包含"
  meetup_orders ||--o{ reviews : "订单评价"

  users {
    varchar id PK
    varchar email UK
    varchar password_hash
    varchar name
    varchar avatar_url
    enum role "student | admin"
    varchar school
    varchar student_no
    varchar campus_area
    text bio
    enum verification_status "unverified | pending | verified | rejected"
    int credit_score
    int balance_cents "演示余额（分）"
    enum status "active | banned"
    datetime created_at
  }
  verification_codes {
    varchar id PK
    varchar email
    varchar code
    enum purpose "register"
    datetime expires_at
    datetime used_at
    datetime created_at
  }
  sessions {
    varchar id PK "SHA-256(token)"
    varchar user_id FK
    datetime expires_at
    varchar user_agent
    varchar ip
  }
  campus_verifications {
    varchar id PK
    varchar user_id FK
    varchar school
    varchar student_no
    varchar note
    varchar proof_url
    enum status "pending | approved | rejected"
    varchar reviewed_by FK
    varchar review_note
    datetime created_at
    datetime reviewed_at
  }
  categories {
    int id PK
    int parent_id FK "NULL 为顶层大类"
    varchar name
    varchar slug UK
    varchar icon
    varchar color
    int sort_order
    boolean is_active
  }
  balance_transactions {
    varchar id PK
    varchar user_id FK
    enum type "recharge | gift | payment | refund | adjust | income | withdraw"
    int amount_cents
    int balance_after_cents
    varchar description
    datetime created_at
  }
  listings {
    varchar id PK
    varchar seller_id FK
    int category_id FK
    varchar title
    text description
    int price_cents
    int original_price_cents
    enum condition "new | like_new | good | fair"
    varchar campus_area
    varchar meetup_spot
    boolean is_negotiable
    enum status "draft | active | reserved | sold | removed"
    int view_count
    int favorite_count
    datetime published_at
  }
  listing_images {
    varchar id PK
    varchar listing_id FK
    varchar url
    int sort_order
  }
  favorites {
    varchar id PK
    varchar user_id FK
    varchar listing_id FK
    datetime created_at
  }
  recent_views {
    varchar id PK
    varchar user_id FK
    varchar listing_id FK
    datetime viewed_at
  }
  conversations {
    varchar id PK
    varchar listing_id FK
    varchar buyer_id FK
    varchar seller_id FK
    int buyer_unread
    int seller_unread
    datetime last_message_at
  }
  messages {
    varchar id PK
    varchar conversation_id FK
    varchar sender_id FK
    enum type "text | image | system"
    text content
    varchar image_url
    boolean is_masked
    datetime created_at
  }
  meetup_orders {
    varchar id PK
    varchar listing_id FK
    varchar buyer_id FK
    varchar seller_id FK
    datetime meetup_at
    varchar meetup_spot
    text note
    enum status "pending_seller | confirmed | paid | completed | cancelled | expired"
    enum payment_mode "meetup | balance"
    int paid_cents
    datetime paid_at
    varchar handover_code
    datetime confirmed_at
    datetime completed_at
    datetime cancelled_at
    datetime expires_at
  }
  reviews {
    varchar id PK
    varchar order_id FK
    varchar reviewer_id FK
    varchar reviewee_id FK
    int rating
    varchar content
  }
  reports {
    varchar id PK
    varchar reporter_id FK
    enum target_type "listing | user | message"
    varchar target_id
    enum reason "prohibited | fake | harassment | spam | other"
    varchar detail
    enum status "open | resolved | dismissed"
    varchar handled_by FK
    varchar handle_note
    datetime handled_at
  }
  notifications {
    varchar id PK
    varchar user_id FK
    enum type
    varchar title
    varchar content
    varchar link
    datetime read_at
  }
  announcements {
    varchar id PK
    varchar title
    varchar content
    boolean is_published
    varchar created_by FK
  }
  sensitive_words {
    varchar id PK
    varchar word UK
    varchar created_by FK
  }
  audit_logs {
    varchar id PK
    varchar admin_id FK
    varchar action
    varchar target_type
    varchar target_id
    varchar detail
    datetime created_at
  }
```

> 说明：`verification_codes` 通过邮箱与用户关联，未设置外键；`reports.target_id` 为多态引用，按 `target_type` 指向商品、用户、消息、笔记或评论，因此未建立物理外键。具体列名与约束以 `packages/db/src/schema.ts` 与 `packages/db/drizzle/` 下的迁移为准。校园圈 6 张表的结构与关系见文末「校园圈数据表」章节。

## 表职责速览

| 领域 | 表 | 关键约束 |
| --- | --- | --- |
| 账号 | `users`、`sessions`、`verification_codes`、`balance_transactions` | 邮箱唯一；会话主键为令牌摘要；余额流水按用户与时间索引，充值、提现与余额直购均在事务内更新 `users.balance_cents` 并写流水 |
| 校园认证 | `campus_verifications` | 记录审核人、审核备注与时间 |
| 商品 | `categories`、`listings`、`listing_images`、`favorites`、`recent_views` | `categories.parent_id` 自关联形成大类/子类两级；商品只关联叶子分类；收藏 `(user_id, listing_id)` 唯一；全文索引覆盖标题与描述 |
| 沟通 | `conversations`、`messages` | 会话绑定商品与买卖双方，维护双方未读数 |
| 交易订单 | `meetup_orders`、`reviews` | 评价 `(order_id, reviewer_id)` 唯一；按订单卖家字段区分评价角色，分别汇总买/卖家信誉；`payment_mode` 区分面交预约与余额直购，活跃订单唯一性由事务行锁保证 |
| 治理 | `reports`、`sensitive_words`、`audit_logs` | 敏感词唯一；管理员操作留痕；举报目标类型支持 `listing / user / message / post / comment` |
| 通知 | `notifications`、`announcements` | 通知读取时间，公告发布状态 |
| 校园圈 | `posts`、`post_images`、`post_likes`、`post_favorites`、`post_comments`、`user_follows` | 笔记按状态与时间索引；图片保存宽高；点赞/收藏/关注使用联合主键防重；评论软隐藏 |

## 索引与并发设计

- `listings` 建有 ngram 全文索引 `listings_fulltext_idx(title, description)`，用于中文关键词检索。
- `meetup_orders` 建有 `listing_id`、`buyer_id`、`seller_id`、`status` 索引；业务层在事务中使用 `SELECT ... FOR UPDATE` 锁定商品行并按状态检查活跃订单，避免并发重复预约。曾尝试用 STORED 生成列做唯一活跃订单约束，但 MySQL 不支持该表上的生成列组合外键，已移除并改用事务行锁。
- 校园圈 `posts` 建有 `(status, created_at)`、`(category, status, created_at)`、`(author_id, created_at)`、`(listing_id)` 索引，配合 `created_at + id` 游标分页；点赞、收藏与评论计数在事务中通过锁定 `posts` 行更新，联合主键保证重复操作幂等。
- 迁移与种子数据通过 `pnpm db:migrate`、`pnpm db:seed` 执行，种子脚本会按固定顺序清空并重建演示数据。

## 校园圈数据表

`0001_community.sql` 在原有 18 张表基础上新增 6 张表和 1 处枚举调整：

```mermaid
erDiagram
  users ||--o{ posts : "发布(author_id)"
  users ||--o{ post_likes : "点赞"
  users ||--o{ post_favorites : "收藏"
  users ||--o{ post_comments : "评论"
  users ||--o{ user_follows : "关注(follower_id / following_id)"
  posts ||--o{ post_images : "图片"
  posts ||--o{ post_likes : "被点赞"
  posts ||--o{ post_favorites : "被收藏"
  posts ||--o{ post_comments : "评论"
  listings ||--o{ posts : "关联闲置(listing_id, SET NULL)"

  posts {
    varchar id PK
    varchar author_id FK
    varchar title
    text content
    enum category "study | work | daily | social | market"
    varchar campus_area
    varchar listing_id FK
    int like_count
    int favorite_count
    int comment_count
    int view_count
    enum status "published | hidden"
    timestamp created_at
    timestamp updated_at
  }
  post_images {
    varchar id PK
    varchar post_id FK
    varchar url
    int width
    int height
    int sort_order
  }
  post_likes {
    varchar post_id PK,FK
    varchar user_id PK,FK
    timestamp created_at
  }
  post_favorites {
    varchar post_id PK,FK
    varchar user_id PK,FK
    timestamp created_at
  }
  post_comments {
    varchar id PK
    varchar post_id FK
    varchar author_id FK
    varchar content
    enum status "visible | hidden"
    timestamp created_at
  }
  user_follows {
    varchar follower_id PK,FK
    varchar following_id PK,FK
    timestamp created_at
  }
```

| 表 | 关键字段与约束 | 说明 |
| --- | --- | --- |
| `posts` | `author_id` 外键级联；`listing_id` 外键 `SET NULL`；`category` 五类；`status` 为 `published / hidden` | 笔记主表，同时保存点赞、收藏、评论与浏览计数 |
| `post_images` | `post_id` 外键级联；`(post_id, sort_order)` 索引 | 保存图片 URL、原始宽高与顺序，`sort_order=0` 为封面 |
| `post_likes` | 联合主键 `(post_id, user_id)`；`(user_id, created_at)` 索引 | 点赞去重与当前用户点赞态查询 |
| `post_favorites` | 联合主键 `(post_id, user_id)`；`(user_id, created_at)` 索引 | 收藏去重与当前用户收藏态查询 |
| `post_comments` | `post_id`、`author_id` 外键级联；`(post_id, status, created_at)` 索引 | 一级评论，删除采用 `hidden` 软删除并同步减少评论数 |
| `user_follows` | 联合主键 `(follower_id, following_id)`；`(following_id, created_at)` 索引 | 关注关系，接口层禁止关注自己 |

`reports.target_type` 枚举同步扩展为 `listing / user / message / post / comment`；`notifications.type` 为字符串列，新增 `post_like`、`post_comment`、`follow` 三类，无需变更表结构。

## 多级分类与余额（0002）

`0002_catalog_wallet.sql` 新增 2 列、1 张表，并写入分类种子与旧商品归类映射：

```mermaid
erDiagram
  categories ||--o{ categories : "parent_id"
  users ||--o{ balance_transactions : "余额流水"
  balance_transactions {
    varchar id PK
    varchar user_id FK
    enum type "recharge | gift | payment | refund | adjust | income | withdraw"
    int amount_cents
    int balance_after_cents
    varchar description
    datetime created_at
  }
```

| 变更 | 说明 |
| --- | --- |
| `categories.parent_id` | 自关联外键（`ON DELETE RESTRICT`）；`NULL` 表示 6 个顶层大类，非空表示 36 个子分类；迁移中追加子类 INSERT 并将原 30 件商品按 `CASE` 映射到叶子分类 |
| `users.balance_cents` | 演示余额（分），默认 0；种子为买家、卖家等演示账号设置初始余额 |
| `balance_transactions` | 记录余额变动类型、金额、变动后余额与说明；Index `(user_id, created_at)` 支持最近流水查询；充值、提现与余额直购在事务内锁定用户行后更新余额并插入流水 |
| 商品目录数据 | 种子导入 520 条目录商品（36 子类各 15 条，`cl_0001`–`cl_0520`）、24 条历史成交商品与订单、24 组双向评价以及 10 位新增卖家；图片存于 `apps/web/public/demo/catalog`，来源见 `CREDITS.md` |

## 余额直购与提现（0003）

`0003_balance_purchase.sql` 扩展面交订单表与余额流水枚举，不新增数据表：

```mermaid
erDiagram
  meetup_orders {
    varchar id PK
    enum status "pending_seller | confirmed | paid | completed | cancelled | expired"
    enum payment_mode "meetup | balance"
    int paid_cents
    datetime paid_at
  }
  balance_transactions {
    varchar id PK
    enum type "recharge | gift | payment | refund | adjust | income | withdraw"
    int amount_cents
    int balance_after_cents
  }
```

| 变更 | 说明 |
| --- | --- |
| `meetup_orders.status` | 新增 `paid`（待收货）；余额直购支付成功后写入 `paid`，仅买家可确认收货进入 `completed`，`paid` 不可取消 |
| `meetup_orders.payment_mode` | 新增枚举 `meetup / balance`，默认 `meetup` 且非空，用于复用同一订单表承载面交预约与余额直购 |
| `meetup_orders.paid_cents` / `paid_at` | 记录余额直购实付金额与支付时间；订单 DTO 的 `priceCents` 优先取 `paidCents` |
| `balance_transactions.type` | 新增 `income`（卖家售出货款，正数）与 `withdraw`（演示提现，负数）；买家余额购买使用 `payment` 负数流水 |
| 种子兼容 | 既有面交种子数据不传新字段，依赖 `payment_mode` 默认值 `meetup`；重新执行 `pnpm db:seed` 后演示账号余额恢复初始值 |
## 余额冻结与退款

`0004_order_escrow.sql` 扩展订单状态、新增申请理由、申请时间、卖家回复和客服意见。以订单状态与实付金额记录尚未结算的款项，旧版 `paid` 不计入冻结汇总。详见[订单接口](api.md)。
