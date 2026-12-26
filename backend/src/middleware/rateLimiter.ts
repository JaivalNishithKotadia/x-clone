import { NextFunction, Request, Response } from 'express';
import { getRedisClient } from '../config/redis';
import { AuthRequest } from './auth';

interface RateLimitOptions {
  keyPrefix: string;
  windowSeconds: number;
  maxRequests: number;
  message?: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const { keyPrefix, windowSeconds, maxRequests, message } = options;

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const client = getRedisClient();
    if (!client) {
      next();
      return;
    }

    const authReq = req as AuthRequest;
    const key = `rl:${keyPrefix}:${authReq.userId || req.ip || 'guest'}`;

    try {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSeconds);
      }

      if (count > maxRequests) {
        res.status(429).json({
          ok: false,
          error: message || 'Too many requests, please try again later.',
        });
        return;
      }
    } catch (err) {
      console.log('Rate limit check skipped:', err);
    }

    next();
  };
}

export const generalApiLimiter = createRateLimiter({
  keyPrefix: 'api',
  windowSeconds: 60,
  maxRequests: 120,
});

export const authLimiter = createRateLimiter({
  keyPrefix: 'auth',
  windowSeconds: 60,
  maxRequests: 20,
  message: 'Too many login attempts. Try again in a minute.',
});

export const postCreateLimiter = createRateLimiter({
  keyPrefix: 'post_create',
  windowSeconds: 60,
  maxRequests: 15,
  message: 'Slow down a bit before posting again.',
});