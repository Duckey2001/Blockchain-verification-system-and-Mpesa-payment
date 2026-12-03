import pool from '../config/database';
import { User, UserWithoutPassword } from '../types';

export class UserModel {
  static async findByEmail(email: string): Promise<User | null> {
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    return result.rows[0] || null;
  }

  static async findById(id: number): Promise<User | null> {
    const result = await pool.query(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  }

  static async create(userData: {
    username: string;
    email: string;
    password_hash: string;
    role: string;
    full_name: string;
  }): Promise<User> {
    const { username, email, password_hash, role, full_name } = userData;
    
    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash, role, full_name, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [username, email, password_hash, role, full_name, true]
    );
    
    return result.rows[0];
  }

  static sanitizeUser(user: User): UserWithoutPassword {
    const { password_hash, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}