CREATE TABLE `balance_transactions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`balance_tx_type` enum('recharge','gift','payment','refund','adjust') NOT NULL DEFAULT 'recharge',
	`amount_cents` int NOT NULL,
	`balance_after_cents` int NOT NULL,
	`description` varchar(200) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `balance_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `categories` ADD `parent_id` int;--> statement-breakpoint
ALTER TABLE `users` ADD `balance_cents` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `balance_transactions` ADD CONSTRAINT `balance_transactions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `balance_tx_user_idx` ON `balance_transactions` (`user_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_parent_id_categories_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `categories_parent_idx` ON `categories` (`parent_id`,`sort_order`);--> statement-breakpoint
INSERT IGNORE INTO categories (id,name,slug,icon,color,sort_order,is_active) VALUES
(1,'数码电子','digital','Smartphone','#DCEBFF',1,1),
(2,'教材书籍','books','BookOpen','#FFEFD6',2,1),
(3,'生活日用','daily','Lamp','#E6F2E2',3,1),
(4,'运动户外','sports','Bike','#DDF3EF',4,1),
(5,'美妆穿搭','fashion','Shirt','#FBE5EC',5,1),
(6,'票券其他','others','Ticket','#ECE8FF',6,1);--> statement-breakpoint
INSERT INTO `categories` (`id`,`name`,`slug`,`parent_id`,`icon`,`color`,`sort_order`,`is_active`) VALUES
(11,'手机','phones',1,'Smartphone','#DCEBFF',1,1),
(12,'平板','tablets',1,'Smartphone','#DCEBFF',2,1),
(13,'笔记本电脑','laptops',1,'Smartphone','#DCEBFF',3,1),
(14,'耳机音箱','audio',1,'Smartphone','#DCEBFF',4,1),
(15,'键盘鼠标','peripherals',1,'Smartphone','#DCEBFF',5,1),
(16,'相机摄影','cameras',1,'Smartphone','#DCEBFF',6,1),
(17,'充电配件','chargers',1,'Smartphone','#DCEBFF',7,1),
(18,'智能穿戴','wearables',1,'Smartphone','#DCEBFF',8,1),
(21,'考研资料','kaoyan',2,'BookOpen','#FFEFD6',1,1),
(22,'公共课教材','public-course-books',2,'BookOpen','#FFEFD6',2,1),
(23,'专业课教材','major-textbooks',2,'BookOpen','#FFEFD6',3,1),
(24,'外语考试','language-exams',2,'BookOpen','#FFEFD6',4,1),
(25,'课外读物','reading-books',2,'BookOpen','#FFEFD6',5,1),
(26,'工具书','reference-books',2,'BookOpen','#FFEFD6',6,1),
(31,'宿舍电器','dorm-appliances',3,'Lamp','#E6F2E2',1,1),
(32,'收纳整理','storage',3,'Lamp','#E6F2E2',2,1),
(33,'厨具水杯','kitchenware',3,'Lamp','#E6F2E2',3,1),
(34,'个护清洁','personal-care',3,'Lamp','#E6F2E2',4,1),
(35,'床品家纺','bedding',3,'Lamp','#E6F2E2',5,1),
(36,'文具办公','stationery',3,'Lamp','#E6F2E2',6,1),
(41,'健身器材','fitness',4,'Bike','#DDF3EF',1,1),
(42,'球类运动','ball-sports',4,'Bike','#DDF3EF',2,1),
(43,'骑行装备','cycling',4,'Bike','#DDF3EF',3,1),
(44,'露营户外','camping',4,'Bike','#DDF3EF',4,1),
(45,'轮滑滑板','skate',4,'Bike','#DDF3EF',5,1),
(46,'运动服饰','sportswear',4,'Bike','#DDF3EF',6,1),
(51,'上衣外套','tops-jackets',5,'Shirt','#FBE5EC',1,1),
(52,'鞋靴','shoes',5,'Shirt','#FBE5EC',2,1),
(53,'箱包配饰','bags-accessories',5,'Shirt','#FBE5EC',3,1),
(54,'美妆护肤','skincare',5,'Shirt','#FBE5EC',4,1),
(55,'饰品首饰','jewelry',5,'Shirt','#FBE5EC',5,1),
(61,'乐器','instruments',6,'Ticket','#ECE8FF',1,1),
(62,'手办玩具','collectibles',6,'Ticket','#ECE8FF',2,1),
(63,'演出门票','event-tickets',6,'Ticket','#ECE8FF',3,1),
(64,'校园卡券','campus-vouchers',6,'Ticket','#ECE8FF',4,1),
(65,'其他好物','other-goods',6,'Ticket','#ECE8FF',5,1);--> statement-breakpoint
UPDATE `listings` SET `category_id` = CASE `category_id`
  WHEN 1 THEN 14
  WHEN 2 THEN 22
  WHEN 3 THEN 31
  WHEN 4 THEN 43
  WHEN 5 THEN 53
  WHEN 6 THEN 62
  ELSE `category_id`
END WHERE `category_id` IN (1,2,3,4,5,6);