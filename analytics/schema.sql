CREATE TABLE visitors (
  browser TEXT PRIMARY KEY,
  country TEXT NOT NULL,
  first_day TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE totals (
  country TEXT PRIMARY KEY,
  views INTEGER NOT NULL,
  first_day TEXT NOT NULL
);
