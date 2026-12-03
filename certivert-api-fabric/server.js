const express = require('express');
const sqlite3 = require('sqlite3');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Database setup
const db = new sqlite3.Database('./dev.db');

// Create users table
db.run(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  password TEXT,
  role TEXT,
  full_name TEXT,
  is_active INTEGER DEFAULT 1
)`);

// Add users
const users = [
  ['admin@certivert.com', 'admin123', 'admin', 'Admin User'],
  ['test@example.com', 'password123', 'user', 'Test User'],
  ['issuer@certivert.com', 'issuer123', 'issuer', 'Certificate Issuer'],
  ['verifier1@certivert.com', 'verifier123', 'verifier', 'Verifier One']
];

users.forEach(user => {
  db.run('INSERT OR IGNORE INTO users (email, password, role, full_name) VALUES (?, ?, ?, ?)', user);
});

console.log('✅ Database ready');

// ================= LOGIN ROUTE =================
app.post('/api/auth/login', (req, res) => {
  const { email, password, role } = req.body;
  
  console.log('Login attempt:', { email, role });
  
  if (!email || !password || !role) {
    return res.status(400).json({ success: false, message: 'All fields required' });
  }
  
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err) {
      console.error('DB error:', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }
    
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    
    if (user.is_active !== 1) {
      return res.status(403).json({ success: false, message: 'Account not active' });
    }
    
    if (password !== user.password) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    
    if (user.role !== role) {
      return res.status(403).json({ success: false, message: `Invalid role. Registered as ${user.role}` });
    }
    
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      'certivert_secret_key_2024',
      { expiresIn: '24h' }
    );
    
    const { password: pwd, ...userData } = user;
    res.json({ success: true, token, user: userData });
  });
});

// ================= REGISTER ROUTE =================
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role } = req.body;
  
  if (!name || !email || !password || !role) {
    return res.status(400).json({ success: false, message: 'All fields required' });
  }
  
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, existing) => {
    if (existing) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }
    
    db.run('INSERT INTO users (email, password, role, full_name) VALUES (?, ?, ?, ?)',
      [email, password, role, name],
      function(err) {
        if (err) {
          return res.status(500).json({ success: false, message: 'Error creating user' });
        }
        res.json({ success: true, message: 'Registration successful!' });
      });
  });
});

// ================= VERIFY ROUTE =================
app.get('/api/auth/verify', (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ success: false, message: 'No token' });
  }
  
  try {
    const decoded = jwt.verify(token, 'certivert_secret_key_2024');
    db.get('SELECT id, email, role, full_name FROM users WHERE id = ?', [decoded.userId], (err, user) => {
      if (!user) {
        return res.status(401).json({ success: false, message: 'User not found' });
      }
      res.json({ success: true, user });
    });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

// ================= HEALTH CHECK =================
app.get('/health', (req, res) => {
  res.json({ status: 'OK', db: true, timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
});