CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT DEFAULT 'user',
  full_name TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  certificate_id TEXT UNIQUE NOT NULL,
  student_name TEXT NOT NULL,
  student_email TEXT,
  course_name TEXT NOT NULL,
  issue_date DATETIME,
  issuer TEXT,
  status TEXT DEFAULT 'active',
  blockchain_hash TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id TEXT UNIQUE,
  certificate_id TEXT,
  from_user TEXT,
  to_user TEXT,
  amount DECIMAL(10,2),
  status TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO users (email, password, role, full_name) 
VALUES ('test@example.com', '$2b$10$YourHashHere', 'user', 'Test User');