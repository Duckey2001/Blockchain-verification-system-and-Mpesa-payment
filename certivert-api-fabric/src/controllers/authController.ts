import { Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import pool from '../config/database';

export class AuthController {
  // ================= REGISTER =================
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, password, role } = req.body as any;

      if (!name || !email || !password || !role) {
        res.status(400).json({ success: false, message: 'All fields are required' });
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        res.status(400).json({ success: false, message: 'Invalid email format' });
        return;
      }

      if (password.length < 6) {
        res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        return;
      }

      const existing = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existing.rows && existing.rows.length > 0) {
        res.status(400).json({ success: false, message: 'User already exists' });
        return;
      }

      const hashedPassword = crypto.createHash('sha256').update(password).digest('hex');
      await pool.query(
        'INSERT INTO users (username, email, password_hash, role, full_name, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [name, email, hashedPassword, role, name, 1]
      );

      res.status(201).json({ success: true, message: 'Registration successful!' });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  }

  // ================= LOGIN =================
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, role } = req.body as any;

      console.log('Login attempt:', { email, role });

      if (!email || !password || !role) {
        res.status(400).json({ success: false, message: 'Email, password and role are required' });
        return;
      }

      const result = await pool.query(
        'SELECT id, email, password_hash, password, role, full_name, is_active FROM users WHERE email = ?',
        [email]
      );
      const user = result.rows?.[0];

      if (!user) {
        console.log('User not found:', email);
        res.status(401).json({ success: false, message: 'Invalid credentials' });
        return;
      }

      console.log('User found:', { email: user.email, role: user.role, is_active: user.is_active });

      if (user.is_active !== 1 && user.is_active !== true) {
        res.status(403).json({ success: false, message: 'Account is not active' });
        return;
      }

      const incomingHash = crypto.createHash('sha256').update(password).digest('hex');
      const storedPassword = user.password_hash || user.password;
      const passwordMatches = storedPassword === incomingHash || storedPassword === password;

      if (!passwordMatches) {
        console.log('Password mismatch for:', email);
        res.status(401).json({ success: false, message: 'Invalid credentials' });
        return;
      }

      if (!user.password_hash && user.password && storedPassword === password) {
        try {
          await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [incomingHash, user.id]);
        } catch (migrationError) {
          console.warn('Password hash migration failed:', migrationError);
        }
      }

      if (user.role !== role) {
        res.status(403).json({ success: false, message: `Invalid role. Registered as ${user.role}` });
        return;
      }

      const jwtSecret = process.env.JWT_SECRET || 'certivert_secret_key_2024';
      const token = jwt.sign({ userId: user.id, email: user.email, role: user.role }, jwtSecret, { expiresIn: '24h' });

      const { password_hash, password: pwd, ...userData } = user;
      res.json({ success: true, token, user: userData });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  }

  // ================= VERIFY TOKEN =================
  static async verifyToken(req: Request, res: Response): Promise<void> {
    try {
      const token = req.headers.authorization?.split(' ')[1];

      if (!token) {
        res.status(401).json({ success: false, message: 'No token provided' });
        return;
      }

      const jwtSecret = process.env.JWT_SECRET || 'certivert_secret_key_2024';
      const decoded = jwt.verify(token, jwtSecret) as any;

      const result = await pool.query('SELECT id, email, role, full_name, is_active FROM users WHERE id = ?', [decoded.userId]);
      const user = result.rows?.[0];

      if (!user) {
        res.status(401).json({ success: false, message: 'User not found' });
        return;
      }

      res.json({ success: true, user });
    } catch (error) {
      console.error('Token verification error:', error);
      res.status(401).json({ success: false, message: 'Invalid token' });
    }
  }
}