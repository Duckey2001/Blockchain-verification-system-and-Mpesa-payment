import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { authRouter } from './routes/authRoute';
import { adminRouter } from './routes/adminRoute';
import { analyticsRouter } from './routes/analyticsRoute';
import { certificateRouter } from './routes/certificateRoute';
import pool from './config/database';

dotenv.config();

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
app.use('/api/auth', authRouter);
app.use('/api/auth/admin', adminRouter);
app.use('/api/auth/admin/analytics', analyticsRouter);
app.use('/api/certificates', certificateRouter);

// Health check
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1 as ok');
    res.json({ status: 'OK', db: true, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ status: 'ERROR', db: false, error: err.message });
  }
});

// =========================
// DATABASE CONNECTION TEST
// =========================
pool.connect((err: any) => {
  if (err) {
    console.error('❌ Database connection failed:', err.message);
  } else {
    console.log('✅ Connected to PostgreSQL database');
  }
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