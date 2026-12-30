CREATE TABLE `planner_journal` (
	`revision` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`item` text NOT NULL,
	`stamp` text NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_current_value` ON `planner_journal` (`owner`,`item`);--> statement-breakpoint
CREATE INDEX `owner_log` ON `planner_journal` (`owner`,`revision`);