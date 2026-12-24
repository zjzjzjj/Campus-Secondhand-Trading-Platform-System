CREATE TABLE `announcements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(80) NOT NULL,
	`content` varchar(300) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(36) NOT NULL,
	`admin_id` varchar(36) NOT NULL,
	`action` varchar(50) NOT NULL,
	`target_type` varchar(30) NOT NULL,
	`target_id` varchar(36) NOT NULL,
	`detail` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `campus_verifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`school` varchar(60) NOT NULL,
	`student_no` varchar(24) NOT NULL,
	`note` varchar(200),
	`proof_url` varchar(500),
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`review_note` varchar(200),
	`reviewed_by` varchar(36),
	`reviewed_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `campus_verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(30) NOT NULL,
	`slug` varchar(40) NOT NULL,
	`icon` varchar(40) NOT NULL DEFAULT 'Package',
	`color` varchar(10) NOT NULL DEFAULT '#E8F0E8',
	`sort_order` int NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_slug_uq` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `conversations` (
	`id` varchar(36) NOT NULL,
	`listing_id` varchar(36) NOT NULL,
	`buyer_id` varchar(36) NOT NULL,
	`seller_id` varchar(36) NOT NULL,
	`last_message_at` datetime,
	`last_message_preview` varchar(160),
	`buyer_unread` int NOT NULL DEFAULT 0,
	`seller_unread` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `conversations_id` PRIMARY KEY(`id`),
	CONSTRAINT `conversations_unique_uq` UNIQUE(`listing_id`,`buyer_id`,`seller_id`)
);
--> statement-breakpoint
CREATE TABLE `favorites` (
	`user_id` varchar(36) NOT NULL,
	`listing_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `favorites_user_id_listing_id_pk` PRIMARY KEY(`user_id`,`listing_id`)
);
--> statement-breakpoint
CREATE TABLE `listing_images` (
	`id` varchar(36) NOT NULL,
	`listing_id` varchar(36) NOT NULL,
	`url` varchar(500) NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `listing_images_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `listings` (
	`id` varchar(36) NOT NULL,
	`seller_id` varchar(36) NOT NULL,
	`category_id` int NOT NULL,
	`title` varchar(60) NOT NULL,
	`description` text NOT NULL,
	`price_cents` int NOT NULL,
	`original_price_cents` int,
	`item_condition` enum('new','like_new','good','fair') NOT NULL,
	`campus_area` varchar(60) NOT NULL,
	`meetup_spot` varchar(120) NOT NULL,
	`status` enum('draft','active','reserved','sold','removed') NOT NULL DEFAULT 'active',
	`view_count` int NOT NULL DEFAULT 0,
	`favorite_count` int NOT NULL DEFAULT 0,
	`is_negotiable` boolean NOT NULL DEFAULT true,
	`published_at` datetime,
	`sold_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `listings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `meetup_orders` (
	`id` varchar(36) NOT NULL,
	`listing_id` varchar(36) NOT NULL,
	`buyer_id` varchar(36) NOT NULL,
	`seller_id` varchar(36) NOT NULL,
	`status` enum('pending_seller','confirmed','completed','cancelled','expired') NOT NULL DEFAULT 'pending_seller',
	`meetup_at` datetime NOT NULL,
	`meetup_spot` varchar(120) NOT NULL,
	`note` varchar(300),
	`handover_code` varchar(6) NOT NULL,
	`cancel_reason` varchar(200),
	`cancelled_by` varchar(36),
	`expires_at` datetime NOT NULL,
	`confirmed_at` datetime,
	`completed_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `meetup_orders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` varchar(36) NOT NULL,
	`conversation_id` varchar(36) NOT NULL,
	`sender_id` varchar(36) NOT NULL,
	`message_type` enum('text','image','system') NOT NULL DEFAULT 'text',
	`content` text NOT NULL,
	`image_url` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`type` varchar(40) NOT NULL,
	`title` varchar(100) NOT NULL,
	`body` varchar(300) NOT NULL,
	`link` varchar(200),
	`read_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `recent_views` (
	`user_id` varchar(36) NOT NULL,
	`listing_id` varchar(36) NOT NULL,
	`viewed_at` datetime NOT NULL,
	CONSTRAINT `recent_views_user_id_listing_id_pk` PRIMARY KEY(`user_id`,`listing_id`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` varchar(36) NOT NULL,
	`reporter_id` varchar(36) NOT NULL,
	`target_type` enum('listing','user','message') NOT NULL,
	`target_id` varchar(36) NOT NULL,
	`reason` varchar(30) NOT NULL,
	`detail` varchar(300),
	`status` enum('open','resolved','dismissed') NOT NULL DEFAULT 'open',
	`handled_by` varchar(36),
	`resolution` varchar(300),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`handled_at` datetime,
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`reviewer_id` varchar(36) NOT NULL,
	`reviewee_id` varchar(36) NOT NULL,
	`rating` int NOT NULL,
	`content` varchar(300),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`),
	CONSTRAINT `reviews_order_reviewer_uq` UNIQUE(`order_id`,`reviewer_id`)
);
--> statement-breakpoint
CREATE TABLE `sensitive_words` (
	`id` int AUTO_INCREMENT NOT NULL,
	`word` varchar(30) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sensitive_words_id` PRIMARY KEY(`id`),
	CONSTRAINT `sensitive_words_word_uq` UNIQUE(`word`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`expires_at` datetime NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(190) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`name` varchar(60) NOT NULL,
	`avatar_url` varchar(500),
	`role` enum('student','admin') NOT NULL DEFAULT 'student',
	`school` varchar(100),
	`student_no` varchar(30),
	`campus_area` varchar(60),
	`bio` varchar(200),
	`verification_status` enum('unverified','pending','verified','rejected') NOT NULL DEFAULT 'unverified',
	`credit_score` int NOT NULL DEFAULT 100,
	`status` enum('active','banned') NOT NULL DEFAULT 'active',
	`banned_reason` varchar(200),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_uq` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `verification_codes` (
	`id` varchar(36) NOT NULL,
	`email` varchar(190) NOT NULL,
	`code` varchar(6) NOT NULL,
	`purpose` varchar(30) NOT NULL DEFAULT 'register',
	`expires_at` datetime NOT NULL,
	`used_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `verification_codes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `campus_verifications` ADD CONSTRAINT `campus_verifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_buyer_id_users_id_fk` FOREIGN KEY (`buyer_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_seller_id_users_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `favorites` ADD CONSTRAINT `favorites_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `favorites` ADD CONSTRAINT `favorites_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listing_images` ADD CONSTRAINT `listing_images_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listings` ADD CONSTRAINT `listings_seller_id_users_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listings` ADD CONSTRAINT `listings_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `meetup_orders` ADD CONSTRAINT `meetup_orders_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `meetup_orders` ADD CONSTRAINT `meetup_orders_buyer_id_users_id_fk` FOREIGN KEY (`buyer_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `meetup_orders` ADD CONSTRAINT `meetup_orders_seller_id_users_id_fk` FOREIGN KEY (`seller_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `messages` ADD CONSTRAINT `messages_conversation_id_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `recent_views` ADD CONSTRAINT `recent_views_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `recent_views` ADD CONSTRAINT `recent_views_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reports` ADD CONSTRAINT `reports_reporter_id_users_id_fk` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_order_id_meetup_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `meetup_orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_reviewer_id_users_id_fk` FOREIGN KEY (`reviewer_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_reviewee_id_users_id_fk` FOREIGN KEY (`reviewee_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_logs_created_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `verifications_user_idx` ON `campus_verifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `conversations_buyer_idx` ON `conversations` (`buyer_id`,`last_message_at`);--> statement-breakpoint
CREATE INDEX `conversations_seller_idx` ON `conversations` (`seller_id`,`last_message_at`);--> statement-breakpoint
CREATE INDEX `listing_images_listing_idx` ON `listing_images` (`listing_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `listings_status_idx` ON `listings` (`status`,`published_at`);--> statement-breakpoint
CREATE INDEX `listings_category_idx` ON `listings` (`category_id`,`status`);--> statement-breakpoint
CREATE INDEX `listings_seller_idx` ON `listings` (`seller_id`,`status`);--> statement-breakpoint
CREATE INDEX `listings_price_idx` ON `listings` (`price_cents`);--> statement-breakpoint
CREATE INDEX `orders_listing_idx` ON `meetup_orders` (`listing_id`,`status`);--> statement-breakpoint
CREATE INDEX `orders_buyer_idx` ON `meetup_orders` (`buyer_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `orders_seller_idx` ON `meetup_orders` (`seller_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `messages_conversation_idx` ON `messages` (`conversation_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`user_id`,`read_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `reports_status_idx` ON `reports` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `reviews_reviewee_idx` ON `reviews` (`reviewee_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `verification_codes_email_idx` ON `verification_codes` (`email`,`purpose`);--> statement-breakpoint
CREATE FULLTEXT INDEX `listings_fulltext_idx` ON `listings` (`title`,`description`) WITH PARSER ngram;