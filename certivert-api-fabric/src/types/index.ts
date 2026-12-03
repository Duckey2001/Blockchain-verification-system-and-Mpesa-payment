export type UserRole =
  | 'admin'
  | 'issuer'
  | 'institution'
  | 'ecol'
  | 'verifier'
  | 'user';

export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  created_at: Date;
  updated_at?: Date;
  last_login?: Date | null;
}

export interface UserWithoutPassword {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: Date;
  updated_at?: Date;
  last_login?: Date | null;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role: 'institution' | 'ecol' | 'issuer' | 'verifier' | 'admin';
  institutionName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  role: UserRole;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  user?: UserWithoutPassword;
  message?: string;
}

export interface JwtPayload {
  userId: number;
  email: string;
  role: string;
  status: string;
  mspId: string; 
}