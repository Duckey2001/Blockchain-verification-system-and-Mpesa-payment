import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JwtPayload } from '../types';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload & { mspId?: string }; // added optional mspId
    }
  }
}

export class AuthMiddleware {
  static verifyToken(req: Request, res: Response, next: NextFunction): void {
    console.log("🔐 Auth middleware hit");
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        res.status(401).json({ 
          success: false, 
          message: 'No authorization header provided' 
        });
        return;
      }

      const token = authHeader.split(' ')[1];
      
      if (!token) {
        res.status(401).json({ 
          success: false, 
          message: 'No token provided' 
        });
        return;
      }

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        throw new Error('JWT_SECRET not configured');
      }

      const decoded = jwt.verify(token, jwtSecret) as JwtPayload;

      // Assign mspId based on role or status
      let mspId: string;
      switch (decoded.role) {
        case 'institution':
          mspId = 'Org2MSP';
          break;
        case 'ecol':
          mspId = 'Org1MSP';
          break;
        case 'admin':
        default:
          mspId = 'Org1MSP';
      }

      req.user = { ...decoded, mspId };

      next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        res.status(401).json({ 
          success: false, 
          message: 'Invalid token' 
        });
      } else if (error instanceof jwt.TokenExpiredError) {
        res.status(401).json({ 
          success: false, 
          message: 'Token expired' 
        });
      } else {
        console.error('Auth middleware error:', error);
        res.status(500).json({ 
          success: false, 
          message: 'Server error during authentication' 
        });
      }
    }
  }
}