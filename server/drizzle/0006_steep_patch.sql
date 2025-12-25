PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_chat_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`owner_id` text NOT NULL,
	`is_private` integer DEFAULT false,
	`created_at` integer
);
--> statement-breakpoint
INSERT INTO `__new_chat_rooms`("id", "name", "owner_id", "is_private", "created_at") SELECT "id", "name", "owner_id", "is_private", "created_at" FROM `chat_rooms`;--> statement-breakpoint
DROP TABLE `chat_rooms`;--> statement-breakpoint
ALTER TABLE `__new_chat_rooms` RENAME TO `chat_rooms`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_friends` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`friend_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
INSERT INTO `__new_friends`("id", "user_id", "friend_id", "status", "created_at") SELECT "id", "user_id", "friend_id", "status", "created_at" FROM `friends`;--> statement-breakpoint
DROP TABLE `friends`;--> statement-breakpoint
ALTER TABLE `__new_friends` RENAME TO `friends`;--> statement-breakpoint
CREATE UNIQUE INDEX `friends_user_friend_unique` ON `friends` (`user_id`,`friend_id`);