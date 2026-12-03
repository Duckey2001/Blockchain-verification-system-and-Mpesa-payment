import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/database';
import { JwtPayload } from '../types';

export class AdminController {

  // ================= VERIFY ADMIN =================
  private static verifyAdmin(req: Request): JwtPayload {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) throw new Error('No token provided');

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) throw new Error('JWT_SECRET not configured');

    const decoded = jwt.verify(token, jwtSecret) as JwtPayload;

    if (decoded.role !== 'admin') {
      throw new Error('Access denied. Admin only.');
    }

    return decoded;
  }

  // ================= NORMALIZE ID =================
  private static normalizeId(id: string | string[]): string {
    const raw = Array.isArray(id) ? id[0] : id;

    // remove optional prefix like "u123"
    return raw.startsWith('u') ? raw.slice(1) : raw;
  }

  // ================= PENDING USERS =================
  static async getPendingInstitutions(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT id, name, email, institution_name, role, status, "createdAt"
        FROM users
        WHERE role = 'institution' AND status = 'pending'
        ORDER BY "createdAt" DESC
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(403).json({
        success: false,
        message: (error as Error).message
      });
    }
  }

  static async getPendingAdmins(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT id, name, email, institution_name, role, status, "createdAt"
        FROM users
        WHERE role = 'admin' AND status = 'pending'
        ORDER BY "createdAt" DESC
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(403).json({
        success: false,
        message: (error as Error).message
      });
    }
  }

  static async getPendingEcolUsers(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT id, name, email, institution_name, role, status, "createdAt"
        FROM users
        WHERE role = 'ecol' AND status = 'pending'
        ORDER BY "createdAt" DESC
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(403).json({
        success: false,
        message: (error as Error).message
      });
    }
  }

  // ================= ALL USERS =================
  static async getAllInstitutions(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT * FROM users WHERE role = 'institution'
        ORDER BY "createdAt" DESC
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async getAllAdmins(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT * FROM users WHERE role = 'admin'
        ORDER BY "createdAt" DESC
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async getAllEcolUsers(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT * FROM users WHERE role = 'ecol'
        ORDER BY "createdAt" DESC
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  // ================= APPROVE / REJECT =================
  static async approveInstitution(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const id = AdminController.normalizeId(req.params.id);

      await pool.query(
        `UPDATE users SET status = 'approved'
         WHERE id = $1 AND role = 'institution'`,
        [id]
      );

      res.json({ success: true, message: 'Institution approved' });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async rejectInstitution(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const id = AdminController.normalizeId(req.params.id);

      await pool.query(
        `UPDATE users SET status = 'rejected'
         WHERE id = $1 AND role = 'institution'`,
        [id]
      );

      res.json({ success: true, message: 'Institution rejected' });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async approveAdmin(req: Request, res: Response) {
    try {
      const decoded = AdminController.verifyAdmin(req);
      const id = AdminController.normalizeId(req.params.id);

      if (decoded.userId === parseInt(id)) {
        return res.status(403).json({
          success: false,
          message: 'Cannot approve yourself'
        });
      }

      await pool.query(
        `UPDATE users SET status = 'approved'
         WHERE id = $1 AND role = 'admin'`,
        [id]
      );

      res.json({ success: true, message: 'Admin approved' });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async rejectAdmin(req: Request, res: Response) {
    try {
      const decoded = AdminController.verifyAdmin(req);
      const id = AdminController.normalizeId(req.params.id);

      if (decoded.userId === parseInt(id)) {
        return res.status(403).json({
          success: false,
          message: 'Cannot reject yourself'
        });
      }

      await pool.query(
        `UPDATE users SET status = 'rejected'
         WHERE id = $1 AND role = 'admin'`,
        [id]
      );

      res.json({ success: true, message: 'Admin rejected' });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async approveUser(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const id = AdminController.normalizeId(req.params.id);

      await pool.query(
        `UPDATE users SET status = 'approved'
         WHERE id = $1`,
        [id]
      );

      res.json({ success: true });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  static async rejectUser(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const id = AdminController.normalizeId(req.params.id);

      await pool.query(
        `UPDATE users SET status = 'rejected'
         WHERE id = $1`,
        [id]
      );

      res.json({ success: true });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  // ================= DASHBOARD COUNTS =================
  static async getCounts(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const total = await pool.query(`SELECT COUNT(*) FROM users`);
      const approved = await pool.query(`SELECT COUNT(*) FROM users WHERE status='approved'`);
      const pending = await pool.query(`SELECT COUNT(*) FROM users WHERE status='pending'`);
      const rejected = await pool.query(`SELECT COUNT(*) FROM users WHERE status='rejected'`);
      const institutionCount = await pool.query(`SELECT COUNT(*) FROM users WHERE role='institution'`);
      const adminCount = await pool.query(`SELECT COUNT(*) FROM users WHERE role='admin'`);
      const ecolCount = await pool.query(`SELECT COUNT(*) FROM users WHERE role='ecol'`);

      res.json({
        total: parseInt(total.rows[0].count, 10),
        approved: parseInt(approved.rows[0].count, 10),
        pending: parseInt(pending.rows[0].count, 10),
        rejected: parseInt(rejected.rows[0].count, 10),
        byRole: {
          institutions: parseInt(institutionCount.rows[0].count, 10),
          admins: parseInt(adminCount.rows[0].count, 10),
          ecol: parseInt(ecolCount.rows[0].count, 10),
        },
      });

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  // ================= ACTIVITY LOG =================
  static async getActivityLog(req: Request, res: Response) {
    try {
      AdminController.verifyAdmin(req);

      const result = await pool.query(`
        SELECT * FROM activity_log
        ORDER BY time DESC
        LIMIT 50
      `);

      res.json(result.rows);

    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }
}