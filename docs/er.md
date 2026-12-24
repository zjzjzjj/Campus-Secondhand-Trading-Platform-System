# 数据模型与 ER 图

数据库共 18 张表，使用 MySQL 8、InnoDB、`utf8mb4` 字符集。迁移文件位于 `packages/db/drizzle/0000_init.sql`，并在末尾追加了 `listings` 的 ngram 全文索引 `listings_fulltext_idx`。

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
    varchar name
    varchar slug UK
    varchar icon
    varchar color
    int sort_order
    boolean is_active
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
    enum status "pending_seller | confirmed | completed | cancelled | expired"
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

> 说明：`verification_codes` 通过邮箱与用户关联，未设置外键；`reports.target_id` 为多态引用，按 `target_type` 指向商品、用户或消息，因此未建立物理外键。具体列名与约束以 `packages/db/src/schema.ts` 和 `packages/db/drizzle/0000_init.sql` 为准。

## 表职责速览

| 领域 | 表 | 关键约束 |
| --- | --- | --- |
| 账号 | `users`、`sessions`、`verification_codes` | 邮箱唯一；会话主键为令牌摘要 |
| 校园认证 | `campus_verifications` | 记录审核人、审核备注与时间 |
| 商品 | `categories`、`listings`、`listing_images`、`favorites`、`recent_views` | 收藏 `(user_id, listing_id)` 唯一；全文索引覆盖标题与描述 |
| 沟通 | `conversations`、`messages` | 会话绑定商品与买卖双方，维护双方未读数 |
| 面交 | `meetup_orders`、`reviews` | 评价 `(order_id, reviewer_id)` 唯一；活跃订单唯一性由事务行锁保证 |
| 治理 | `reports`、`sensitive_words`、`audit_logs` | 敏感词唯一；管理员操作留痕 |
| 通知 | `notifications`、`announcements` | 通知读取时间，公告发布状态 |

## 索引与并发设计

- `listings` 建有 ngram 全文索引 `listings_fulltext_idx(title, description)`，用于中文关键词检索。
- `meetup_orders` 建有 `listing_id`、`buyer_id`、`seller_id`、`status` 索引；业务层在事务中使用 `SELECT ... FOR UPDATE` 锁定商品行并按状态检查活跃订单，避免并发重复预约。曾尝试用 STORED 生成列做唯一活跃订单约束，但 MySQL 不支持该表上的生成列组合外键，已移除并改用事务行锁。
- 迁移与种子数据通过 `pnpm db:migrate`、`pnpm db:seed` 执行，种子脚本会按固定顺序清空并重建演示数据。