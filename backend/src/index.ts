import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { connectDatabase, getDatabaseStatus } from './config/db';
import { connectRedis, getRedisStatus } from './config/redis';
import { generalApiLimiter } from './middleware/rateLimiter';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import postRoutes from './routes/postRoutes';
import notificationRoutes from './routes/notificationRoutes';
import exploreRoutes from './routes/exploreRoutes';
import aiRoutes from './routes/aiRoutes';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json());

// log requests in terminal
app.use((req, _res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    database: getDatabaseStatus(),
    redis: getRedisStatus(),
  });
});

app.use('/api', generalApiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', exploreRoutes);

// 404 fallback
app.use((req: Request, res: Response) => {
  res.status(404).json({
    ok: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json({
    ok: false,
    error: 'Something went wrong on the server.',
  });
});

async function start() {
  try {
    await connectDatabase();
    await connectRedis();

    app.listen(PORT, HOST, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Could not start server:', err);
    process.exit(1);
  }
}

start();