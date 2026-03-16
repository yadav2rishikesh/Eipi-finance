import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getCollection } from './db';
import { v4 as uuidv4 } from 'uuid';

const JWT_SECRET = process.env.JWT_SECRET || 'eipi-finance-secret-key-2025';
const JWT_EXPIRES_IN = '7d';

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}

export function generateToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      status: user.status
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

export async function getUserFromRequest(request) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7);
  const decoded = verifyToken(token);
  if (!decoded) return null;
  
  const users = await getCollection('users');
  const user = await users.findOne({ id: decoded.userId });
  return user;
}

// Create user with status (for admin/ceo creating users - auto approved)
export async function createUser(email, password, name, role, status = 'approved') {
  const users = await getCollection('users');
  const existing = await users.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new Error('User already exists');
  }
  
  const hashedPassword = await hashPassword(password);
  const user = {
    id: uuidv4(),
    email: email.toLowerCase(),
    password: hashedPassword,
    name,
    role,
    status, // 'pending_approval', 'approved', 'rejected'
    created_at: new Date(),
    approved_at: status === 'approved' ? new Date() : null,
    approved_by: null,
    rejected_at: null,
    rejected_by: null,
    rejection_reason: null
  };
  
  await users.insertOne(user);
  return { ...user, password: undefined };
}

// Register user (self-registration - pending approval)
export async function registerUser(email, password, name, role) {
  // Only allow certain roles for self-registration
  const allowedRoles = ['sales_manager', 'finance', 'bd_team', 'sales_team'];
  if (!allowedRoles.includes(role)) {
    throw new Error('Invalid role for self-registration');
  }
  
  return createUser(email, password, name, role, 'pending_approval');
}

export async function loginUser(email, password) {
  const users = await getCollection('users');
  const user = await users.findOne({ email: email.toLowerCase() });
  
  if (!user) {
    return { error: 'Invalid email or password' };
  }
  
  const isValid = await verifyPassword(password, user.password);
  
  if (!isValid) {
    return { error: 'Invalid email or password' };
  }
  
  // Check user status
  if (user.status === 'pending_approval') {
    return { error: 'Your registration is pending approval. Please wait for administrator approval.' };
  }
  
  if (user.status === 'rejected') {
    return { error: 'Your registration was not approved. Please contact your administrator.' };
  }
  
  const token = generateToken(user);
  return { user: { ...user, password: undefined }, token };
}

export const ROLES = {
  BD_TEAM: 'bd_team',
  SALES_TEAM: 'sales_team',
  SALES_MANAGER: 'sales_manager',
  FINANCE: 'finance',
  CEO: 'ceo',
  ADMIN: 'admin'
};

// Roles available for self-registration (no CEO/Admin)
export const REGISTRATION_ROLES = [
  { value: 'sales_manager', label: 'Sales Manager' },
  { value: 'finance', label: 'Finance' },
  { value: 'bd_team', label: 'BD Team' },
  { value: 'sales_team', label: 'Sales Team' }
];

export function canUpload(role) {
  return ['bd_team', 'sales_team', 'sales_manager', 'ceo', 'admin', 'finance'].includes(role);
}

export function canApprove(role) {
  return ['ceo', 'admin'].includes(role);
}
