import {
  boolean,
  datetime,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  type AnyMySqlColumn,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    email: varchar("email", { length: 190 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    avatarUrl: varchar("avatar_url", { length: 500 }),
    role: mysqlEnum("role", ["student", "admin"]).notNull().default("student"),
    school: varchar("school", { length: 100 }),
    studentNo: varchar("student_no", { length: 30 }),
    campusArea: varchar("campus_area", { length: 60 }),
    bio: varchar("bio", { length: 200 }),
    verificationStatus: mysqlEnum("verification_status", [
      "unverified",
      "pending",
      "verified",
      "rejected",
    ])
      .notNull()
      .default("unverified"),
    creditScore: int("credit_score").notNull().default(100),
    balanceCents: int("balance_cents").notNull().default(0),
    status: mysqlEnum("status", ["active", "banned"]).notNull().default("active"),
    bannedReason: varchar("banned_reason", { length: 200 }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [uniqueIndex("users_email_uq").on(table.email)],
);

export const verificationCodes = mysqlTable(
  "verification_codes",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    email: varchar("email", { length: 190 }).notNull(),
    code: varchar("code", { length: 6 }).notNull(),
    purpose: varchar("purpose", { length: 30 }).notNull().default("register"),
    expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
    usedAt: datetime("used_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("verification_codes_email_idx").on(table.email, table.purpose)],
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const campusVerifications = mysqlTable(
  "campus_verifications",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    school: varchar("school", { length: 60 }).notNull(),
    studentNo: varchar("student_no", { length: 24 }).notNull(),
    note: varchar("note", { length: 200 }),
    proofUrl: varchar("proof_url", { length: 500 }),
    status: mysqlEnum("status", ["pending", "approved", "rejected"]).notNull().default("pending"),
    reviewNote: varchar("review_note", { length: 200 }),
    reviewedBy: varchar("reviewed_by", { length: 36 }),
    reviewedAt: datetime("reviewed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("verifications_user_idx").on(table.userId, table.createdAt)],
);

export const categories = mysqlTable(
  "categories",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 30 }).notNull(),
    slug: varchar("slug", { length: 40 }).notNull(),
    parentId: int("parent_id").references((): AnyMySqlColumn => categories.id, { onDelete: "restrict" }),
    icon: varchar("icon", { length: 40 }).notNull().default("Package"),
    color: varchar("color", { length: 10 }).notNull().default("#E8F0E8"),
    sortOrder: int("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("categories_slug_uq").on(table.slug),
    index("categories_parent_idx").on(table.parentId, table.sortOrder),
  ],
);

export const listings = mysqlTable(
  "listings",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    sellerId: varchar("seller_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: int("category_id")
      .notNull()
      .references(() => categories.id),
    title: varchar("title", { length: 60 }).notNull(),
    description: text("description").notNull(),
    priceCents: int("price_cents").notNull(),
    originalPriceCents: int("original_price_cents"),
    condition: mysqlEnum("item_condition", ["new", "like_new", "good", "fair"]).notNull(),
    campusArea: varchar("campus_area", { length: 60 }).notNull(),
    meetupSpot: varchar("meetup_spot", { length: 120 }).notNull(),
    status: mysqlEnum("status", ["draft", "active", "reserved", "sold", "removed"])
      .notNull()
      .default("active"),
    viewCount: int("view_count").notNull().default(0),
    favoriteCount: int("favorite_count").notNull().default(0),
    isNegotiable: boolean("is_negotiable").notNull().default(true),
    publishedAt: datetime("published_at", { mode: "date" }),
    soldAt: datetime("sold_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("listings_status_idx").on(table.status, table.publishedAt),
    index("listings_category_idx").on(table.categoryId, table.status),
    index("listings_seller_idx").on(table.sellerId, table.status),
    index("listings_price_idx").on(table.priceCents),
  ],
);

export const listingImages = mysqlTable(
  "listing_images",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    listingId: varchar("listing_id", { length: 36 })
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    url: varchar("url", { length: 500 }).notNull(),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("listing_images_listing_idx").on(table.listingId, table.sortOrder)],
);

export const favorites = mysqlTable(
  "favorites",
  {
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    listingId: varchar("listing_id", { length: 36 })
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.listingId] })],
);

export const recentViews = mysqlTable(
  "recent_views",
  {
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    listingId: varchar("listing_id", { length: 36 })
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    viewedAt: datetime("viewed_at", { mode: "date" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.listingId] })],
);

export const posts = mysqlTable(
  "posts",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    authorId: varchar("author_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 60 }).notNull(),
    content: text("content").notNull(),
    category: mysqlEnum("category", ["study", "work", "daily", "social", "market"]).notNull(),
    campusArea: varchar("campus_area", { length: 60 }).notNull(),
    listingId: varchar("listing_id", { length: 36 }).references(() => listings.id, { onDelete: "set null" }),
    likeCount: int("like_count").notNull().default(0),
    favoriteCount: int("favorite_count").notNull().default(0),
    commentCount: int("comment_count").notNull().default(0),
    viewCount: int("view_count").notNull().default(0),
    status: mysqlEnum("status", ["published", "hidden"]).notNull().default("published"),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("posts_status_created_idx").on(table.status, table.createdAt),
    index("posts_category_created_idx").on(table.category, table.status, table.createdAt),
    index("posts_author_created_idx").on(table.authorId, table.createdAt),
    index("posts_listing_idx").on(table.listingId),
  ],
);

export const postImages = mysqlTable(
  "post_images",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    postId: varchar("post_id", { length: 36 })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    url: varchar("url", { length: 500 }).notNull(),
    width: int("width").notNull().default(1200),
    height: int("height").notNull().default(1600),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("post_images_post_idx").on(table.postId, table.sortOrder)],
);

export const postLikes = mysqlTable(
  "post_likes",
  {
    postId: varchar("post_id", { length: 36 })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index("post_likes_user_idx").on(table.userId, table.createdAt),
  ],
);

export const postFavorites = mysqlTable(
  "post_favorites",
  {
    postId: varchar("post_id", { length: 36 })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index("post_favorites_user_idx").on(table.userId, table.createdAt),
  ],
);

export const postComments = mysqlTable(
  "post_comments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    postId: varchar("post_id", { length: 36 })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: varchar("author_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: varchar("content", { length: 300 }).notNull(),
    status: mysqlEnum("status", ["visible", "hidden"]).notNull().default("visible"),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("post_comments_post_idx").on(table.postId, table.status, table.createdAt)],
);

export const userFollows = mysqlTable(
  "user_follows",
  {
    followerId: varchar("follower_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: varchar("following_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.followerId, table.followingId] }),
    index("user_follows_following_idx").on(table.followingId, table.createdAt),
  ],
);

export const conversations = mysqlTable(
  "conversations",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    listingId: varchar("listing_id", { length: 36 })
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    buyerId: varchar("buyer_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sellerId: varchar("seller_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastMessageAt: datetime("last_message_at", { mode: "date" }),
    lastMessagePreview: varchar("last_message_preview", { length: 160 }),
    buyerUnread: int("buyer_unread").notNull().default(0),
    sellerUnread: int("seller_unread").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("conversations_unique_uq").on(table.listingId, table.buyerId, table.sellerId),
    index("conversations_buyer_idx").on(table.buyerId, table.lastMessageAt),
    index("conversations_seller_idx").on(table.sellerId, table.lastMessageAt),
  ],
);

export const messages = mysqlTable(
  "messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    conversationId: varchar("conversation_id", { length: 36 })
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: varchar("sender_id", { length: 36 }).notNull(),
    type: mysqlEnum("message_type", ["text", "image", "system"]).notNull().default("text"),
    content: text("content").notNull(),
    imageUrl: varchar("image_url", { length: 500 }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("messages_conversation_idx").on(table.conversationId, table.createdAt)],
);

export const meetupOrders = mysqlTable(
  "meetup_orders",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    listingId: varchar("listing_id", { length: 36 })
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    buyerId: varchar("buyer_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sellerId: varchar("seller_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: mysqlEnum("status", [
      "pending_seller",
      "confirmed",
      "paid",
      "completed",
      "cancelled",
      "expired",
      "balance_pending",
      "frozen",
      "refund_pending",
      "refund_rejected",
      "disputed",
      "refunded",
    ])
      .notNull()
      .default("pending_seller"),
    paymentMode: mysqlEnum("payment_mode", ["meetup", "balance"]).notNull().default("meetup"),
    refundReason: varchar("refund_reason", { length: 200 }),
    refundRequestedAt: datetime("refund_requested_at", { mode: "date", fsp: 3 }),
    sellerReply: varchar("seller_reply", { length: 200 }),
    resolution: varchar("refund_resolution", { length: 200 }),
    paidCents: int("paid_cents"),
    paidAt: datetime("paid_at", { mode: "date" }),
    meetupAt: datetime("meetup_at", { mode: "date" }).notNull(),
    meetupSpot: varchar("meetup_spot", { length: 120 }).notNull(),
    note: varchar("note", { length: 300 }),
    handoverCode: varchar("handover_code", { length: 6 }).notNull(),
    cancelReason: varchar("cancel_reason", { length: 200 }),
    cancelledBy: varchar("cancelled_by", { length: 36 }),
    expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
    confirmedAt: datetime("confirmed_at", { mode: "date" }),
    completedAt: datetime("completed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("orders_listing_idx").on(table.listingId, table.status),
    index("orders_buyer_idx").on(table.buyerId, table.createdAt),
    index("orders_seller_idx").on(table.sellerId, table.createdAt),
  ],
);

export const reviews = mysqlTable(
  "reviews",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .references(() => meetupOrders.id, { onDelete: "cascade" }),
    reviewerId: varchar("reviewer_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    revieweeId: varchar("reviewee_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: int("rating").notNull(),
    content: varchar("content", { length: 300 }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("reviews_order_reviewer_uq").on(table.orderId, table.reviewerId),
    index("reviews_reviewee_idx").on(table.revieweeId, table.createdAt),
  ],
);

export const balanceTransactions = mysqlTable(
  "balance_transactions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: mysqlEnum("balance_tx_type", [
      "recharge",
      "gift",
      "payment",
      "refund",
      "adjust",
      "income",
      "withdraw",
    ])
      .notNull()
      .default("recharge"),
    amountCents: int("amount_cents").notNull(),
    balanceAfterCents: int("balance_after_cents").notNull(),
    description: varchar("description", { length: 200 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("balance_tx_user_idx").on(table.userId, table.createdAt)],
);

export const reports = mysqlTable(
  "reports",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    reporterId: varchar("reporter_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: mysqlEnum("target_type", ["listing", "user", "message", "post", "comment"]).notNull(),
    targetId: varchar("target_id", { length: 36 }).notNull(),
    reason: varchar("reason", { length: 30 }).notNull(),
    detail: varchar("detail", { length: 300 }),
    status: mysqlEnum("status", ["open", "resolved", "dismissed"]).notNull().default("open"),
    handledBy: varchar("handled_by", { length: 36 }),
    resolution: varchar("resolution", { length: 300 }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    handledAt: datetime("handled_at", { mode: "date" }),
  },
  (table) => [index("reports_status_idx").on(table.status, table.createdAt)],
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 40 }).notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    body: varchar("body", { length: 300 }).notNull(),
    link: varchar("link", { length: 200 }),
    readAt: datetime("read_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("notifications_user_idx").on(table.userId, table.readAt, table.createdAt)],
);

export const announcements = mysqlTable("announcements", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 80 }).notNull(),
  content: varchar("content", { length: 300 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const sensitiveWords = mysqlTable(
  "sensitive_words",
  {
    id: int("id").autoincrement().primaryKey(),
    word: varchar("word", { length: 30 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("sensitive_words_word_uq").on(table.word)],
);

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    adminId: varchar("admin_id", { length: 36 }).notNull(),
    action: varchar("action", { length: 50 }).notNull(),
    targetType: varchar("target_type", { length: 30 }).notNull(),
    targetId: varchar("target_id", { length: 36 }).notNull(),
    detail: varchar("detail", { length: 500 }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)],
);

export type User = typeof users.$inferSelect;
export type Listing = typeof listings.$inferSelect;
export type ListingImage = typeof listingImages.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type MeetupOrder = typeof meetupOrders.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type BalanceTransaction = typeof balanceTransactions.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type CampusVerification = typeof campusVerifications.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type PostImage = typeof postImages.$inferSelect;
export type PostComment = typeof postComments.$inferSelect;
export type UserFollow = typeof userFollows.$inferSelect;