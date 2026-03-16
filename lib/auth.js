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
      name: user.name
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

export async function createUser(email, password, name, role) {
  const users = await getCollection('users');
  const existing = await users.findOne({ email });
  if (existing) {
    throw new Error('User already exists');
  }
  
  const hashedPassword = await hashPassword(password);
  const user = {
    id: uuidv4(),
    email,
    password: hashedPassword,
    name,
    role,
    created_at: new Date()
  };
  
  await users.insertOne(user);
  return { ...user, password: undefined };
}

export async function loginUser(email, password) {
  const users = await getCollection('users');
  const user = await users.findOne({ email });
  if (!user) {
    return null;
  }
  
  const isValid = await verifyPassword(password, user.password);
  if (!isValid) {
    return null;
  }
  
  const token = generateToken(user);
  return { user: { ...user, password: undefined }, token };
}

export const ROLES = {
  BD_TEAM: 'bd_team',
  SALES_TEAM: 'sales_team',
  SALES_MANAGER: 'sales_manager',
  CEO: 'ceo',
  ADMIN: 'admin'
};

export function canUpload(role) {
  return ['bd_team', 'sales_team', 'sales_manager', 'ceo', 'admin'].includes(role);
}

export function canApprove(role) {
  return ['ceo', 'admin'].includes(role);
}
