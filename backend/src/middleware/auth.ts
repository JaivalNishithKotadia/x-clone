import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { UserModel } from '../models/User';

export interface AuthRequest extends Request {
  userId?: string;
}

interface TokenPayload {
  userId: string;
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev_fallback_secret_change_me';
}

export function signAuthToken(userId: string): string {
  return jwt.sign({ userId }, getJwtSecret(), { expiresIn: '7d' });
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      ok: false,
      error: 'Missing or invalid Authorization header. Expected: Bearer <token>',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'Authentication token is empty.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as TokenPayload;

    // Guard against stale Stage 2 non-ObjectId tokens (e.g. "u_dev")
    if (!decoded.userId || !Types.ObjectId.isValid(decoded.userId)) {
      res.status(401).json({
        ok: false,
        error: 'Session is no longer valid. Please log in again.',
      });
      return;
    }

    const exists = await UserModel.exists({ _id: decoded.userId });
    if (!exists) {
      res.status(401).json({
        ok: false,
        error: 'Session is no longer valid. Please log in again.',
      });
      return;
    }

    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({
      ok: false,
      error: 'Invalid or expired authentication token.',
    });
  }
}