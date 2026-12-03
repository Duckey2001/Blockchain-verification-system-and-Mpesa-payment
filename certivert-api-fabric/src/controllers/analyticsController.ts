import { Request, Response } from 'express';
import pool from '../config/database';

export class AnalyticsController {

  // =========================
  // ACTIVITY LOG
  // =========================
  static async getActivityLog(req: Request, res: Response) {
    try {
      const result = await pool.query(`
        SELECT * FROM activity_log
        ORDER BY "createdAt" DESC
        LIMIT 100
      `);

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error: any) {
      console.error('GET ACTIVITY LOG ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch activity log',
        error: error.message,
      });
    }
  }

  // =========================
  // SYSTEM COUNTS
  // =========================
  static async getCounts(req: Request, res: Response) {
    try {
      const users = await pool.query(`SELECT COUNT(*) FROM users`);
      const certificates = await pool.query(`SELECT COUNT(*) FROM certificates`);

      res.json({
        success: true,
        data: {
          users: parseInt(users.rows[0].count),
          certificates: parseInt(certificates.rows[0].count),
        },
      });
    } catch (error: any) {
      console.error('GET COUNTS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch counts',
        error: error.message,
      });
    }
  }

  // =========================
  // ANALYTICS TRENDS
  // =========================
  static async getAnalyticsTrends(req: Request, res: Response) {
    try {
      const result = await pool.query(`
        SELECT DATE("createdAt") as date, COUNT(*) as total
        FROM certificates
        GROUP BY DATE("createdAt")
        ORDER BY date ASC
        LIMIT 30
      `);

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error: any) {
      console.error('GET ANALYTICS TRENDS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch trends',
        error: error.message,
      });
    }
  }

  // =========================
  // TOP INSTITUTIONS
  // =========================
  static async getTopInstitutions(req: Request, res: Response) {
    try {
      const result = await pool.query(`
        SELECT u.institution_name, COUNT(c.id) as total_certificates
        FROM certificates c
        JOIN users u ON u.msp_id = c."issuerCode"
        WHERE u.role = 'institution'
        GROUP BY u.institution_name
        ORDER BY total_certificates DESC
        LIMIT 10
      `);

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error: any) {
      console.error('GET TOP INSTITUTIONS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch top institutions',
        error: error.message,
      });
    }
  }

  // =========================
  // SUMMARY
  // =========================
  static async getAnalyticsSummary(req: Request, res: Response) {
    try {
      const total = await pool.query(`SELECT COUNT(*) FROM certificates`);
      const today = await pool.query(`
        SELECT COUNT(*) FROM certificates
        WHERE DATE("createdAt") = CURRENT_DATE
      `);

      res.json({
        success: true,
        data: {
          totalCertificates: parseInt(total.rows[0].count),
          todayCertificates: parseInt(today.rows[0].count),
        },
      });
    } catch (error: any) {
      console.error('GET SUMMARY ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch summary',
        error: error.message,
      });
    }
  }

  // =====================================================
  // ================= ECOL DASHBOARD =====================
  // =====================================================

  // =========================
  // ECOL STATS (MATCHES UI)
  // =========================
  static async getEcolStats(req: Request, res: Response) {
    try {
      const total = await pool.query(`SELECT COUNT(*) FROM certificates`);

      const today = await pool.query(`
        SELECT COUNT(*) FROM certificates
        WHERE DATE("createdAt") = CURRENT_DATE
      `);

      const month = await pool.query(`
        SELECT COUNT(*) FROM certificates
        WHERE DATE_TRUNC('month', "createdAt") = DATE_TRUNC('month', CURRENT_DATE)
      `);

      res.json({
        success: true,
        stats: {
          totalIssued: parseInt(total.rows[0].count),
          issuedToday: parseInt(today.rows[0].count),
          issuedThisMonth: parseInt(month.rows[0].count),
        },
      });
    } catch (error: any) {
      console.error('GET ECOL STATS ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch ECOL stats',
      });
    }
  }

  // =========================
  // ECOL HISTORY
  // =========================
  static async getEcolHistory(req: Request, res: Response) {
    try {
      const { filter = 'week', search = '' } = req.query;

      let dateFilter = '';
      if (filter === 'today') {
        dateFilter = `AND DATE("createdAt") = CURRENT_DATE`;
      } else if (filter === 'week') {
        dateFilter = `AND "createdAt" >= NOW() - INTERVAL '7 days'`;
      } else if (filter === 'month') {
        dateFilter = `AND DATE_TRUNC('month', "createdAt") = DATE_TRUNC('month', CURRENT_DATE)`;
      }

      const result = await pool.query(`
        SELECT id,
               "fullName" as student,
               "certificateNumber" as "certificateNumber",
               "examType" as "examType",
               TO_CHAR("createdAt", 'YYYY-MM-DD') as date
        FROM certificates
        WHERE 1=1
        ${dateFilter}
        ${search ? `AND ("fullName" ILIKE '%${search}%' OR "certificateNumber" ILIKE '%${search}%')` : ''}
        ORDER BY "createdAt" DESC
        LIMIT 100
      `);

      res.json({
        success: true,
        history: result.rows,
      });
    } catch (error: any) {
      console.error('GET ECOL HISTORY ERROR:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch history',
      });
    }
  }

  // =========================
  // ECOL WEEKLY TRENDS (UI FORMAT)
  // =========================
  static async getEcolTrends(req: Request, res: Response) {
  try {
    const result = await pool.query(`
      SELECT 
        DATE("createdAt") as date,
        COUNT(*) as count
      FROM certificates
      WHERE "createdAt" >= NOW() - INTERVAL '7 days'
      GROUP BY DATE("createdAt")
      ORDER BY date ASC
    `);

    const formatted = result.rows.map(r => ({
      day: new Date(r.date).toLocaleDateString('en-US', { weekday: 'short' }),
      count: Number(r.count)
    }));

    res.json({
      success: true,
      weekly: formatted
    });

  } catch (error: any) {
    console.error('GET ECOL TRENDS ERROR:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch trends'
    });
  }
}
}