import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pool, { initDatabase } from './config/database';

import { certificateRouter } from './routes/certificateRoute';
import { authRouter } from './routes/authRoute';
import { adminRouter } from './routes/adminRoute';
import { analyticsRouter } from './routes/analyticsRoute';
console.log("📦 analyticsRouter imported");

const app = express();
const PORT = process.env.PORT || 5000;

// =========================
// MIDDLEWARE
// =========================
app.use(
  cors({
    origin: [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://localhost:5174',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5174',
    ],
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// =========================
// ROUTES
// =========================
app.get('/', (req, res) => {
  res.json({
    message: 'CertiVert API Server',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      admin: '/api/admin',
      analytics: '/api/analytics',
      certificates: '/api/certificates'
    }
  });
});

app.use('/api/auth', authRouter);

app.use('/api/admin', adminRouter);

app.use('/api/analytics', analyticsRouter);

app.use('/api/certificates', certificateRouter);

// =========================
// HEALTH CHECK
// =========================
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1 as ok');
    res.json({ status: 'OK', db: true, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ status: 'ERROR', db: false, error: err.message });
  }
});

// =========================
// DATABASE INITIALIZATION
// =========================
initDatabase()
  .then(() => {
    console.log('✅ Database initialized');
  })
  .catch((err: any) => {
    console.error('❌ Database initialization failed:', err.message);
  });

// =========================
// DATABASE CONNECTION TEST
// =========================
pool.connect()
  .then((client) => {
    console.log('✅ Connected to PostgreSQL database');
    client.release();
  })
  .catch((err: any) => {
    console.error('❌ Database connection failed:', err.message);
  });

// =========================
// ERROR HANDLING
// =========================
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled rejection:', err);
});

// =========================
// START SERVER
// =========================
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
});