ALTER TABLE `balance_transactions` MODIFY COLUMN `balance_tx_type` enum('recharge','gift','payment','refund','adjust','income','withdraw') NOT NULL DEFAULT 'recharge';--> statement-breakpoint
ALTER TABLE `meetup_orders` MODIFY COLUMN `status` enum('pending_seller','confirmed','paid','completed','cancelled','expired') NOT NULL DEFAULT 'pending_seller';--> statement-breakpoint
ALTER TABLE `meetup_orders` ADD `payment_mode` enum('meetup','balance') DEFAULT 'meetup' NOT NULL;--> statement-breakpoint
ALTER TABLE `meetup_orders` ADD `paid_cents` int;--> statement-breakpoint
ALTER TABLE `meetup_orders` ADD `paid_at` datetime;