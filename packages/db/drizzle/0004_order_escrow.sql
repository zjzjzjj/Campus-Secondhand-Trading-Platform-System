ALTER TABLE `meetup_orders` MODIFY COLUMN `status` enum('pending_seller','confirmed','paid','completed','cancelled','expired','balance_pending','frozen','refund_pending','refund_rejected','disputed','refunded') NOT NULL DEFAULT 'pending_seller',
  ADD `refund_reason` varchar(200),
  ADD `refund_requested_at` datetime(3),
  ADD `seller_reply` varchar(200),
  ADD `refund_resolution` varchar(200);