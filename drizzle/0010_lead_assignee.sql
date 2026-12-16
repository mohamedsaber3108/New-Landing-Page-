ALTER TABLE `enquiries` ADD `assigned_staff_id` integer;--> statement-breakpoint
CREATE INDEX `enquiries_assigned_staff_idx` ON `enquiries` (`assigned_staff_id`);