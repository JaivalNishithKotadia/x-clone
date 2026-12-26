import { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { UserModel, toPublicUser } from '../models/User';
import { AuthRequest, signAuthToken } from '../middleware/auth';
import { pickAvatarColor } from '../utils/helpers';
import { CACHE_KEYS, cacheDel } from '../config/redis';

// POST /api/auth/signup
export async function signup(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { username, password } = req.body ?? {};

    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ ok: false, error: 'Username and password are required.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      res.status(400).json({
        ok: false,
        error: 'Username must be at least 3 characters.',
      });
      return;
    }

    if (password.length < 4) {
      res.status(400).json({
        ok: false,
        error: 'Password must be at least 4 characters.',
      });
      return;
    }

    const duplicate = await UserModel.exists({
      $or: [{ username: cleanUsername }, { handle: cleanUsername }],
    });
    if (duplicate) {
      res.status(409).json({ ok: false, error: 'That username is already taken.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await UserModel.create({
      username: cleanUsername,
      passwordHash,
      handle: cleanUsername,
      name: cleanUsername,
      bio: '',
      avatarColor: pickAvatarColor(cleanUsername),
      isAI: false,
      followers: [],
      following: [],
      onboarded: false,
    });

    const token = signAuthToken(newUser._id.toString());

    res.status(201).json({
      ok: true,
      token,
      user: toPublicUser(newUser),
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login
export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body ?? {};
    const rawIdentifier = body.username ?? body.identifier;
    const { password } = body;

    if (typeof rawIdentifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({
        ok: false,
        error: 'Please enter both username and password.',
      });
      return;
    }

    const identifier = rawIdentifier.trim().toLowerCase().replace(/^@/, '');
    if (!identifier || !password) {
      res.status(400).json({
        ok: false,
        error: 'Please enter both username and password.',
      });
      return;
    }

    const user = await UserModel.findOne({
      isAI: { $ne: true },
      $or: [{ username: identifier }, { handle: identifier }],
    });

    if (!user || !user.passwordHash) {
      res.status(401).json({
        ok: false,
        error: 'Invalid username/handle or password.',
      });
      return;
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      res.status(401).json({
        ok: false,
        error: 'Invalid username/handle or password.',
      });
      return;
    }

    const token = signAuthToken(user._id.toString());

    res.status(200).json({
      ok: true,
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me (Protected)
export async function getMe(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await UserModel.findById(req.userId);
    if (!user) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }

    res.status(200).json({
      ok: true,
      user: toPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/users/onboarding (Protected)
export async function completeOnboarding(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const { name, handle, bio, followUserIds } = req.body ?? {};

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanHandle =
      typeof handle === 'string'
        ? handle.trim().toLowerCase().replace(/^@/, '')
        : '';
    const cleanBio = typeof bio === 'string' ? bio.trim().slice(0, 160) : '';

    if (!cleanName) {
      res.status(400).json({ ok: false, error: 'Display name is required.' });
      return;
    }

    if (!/^[a-z0-9_]{3,20}$/.test(cleanHandle)) {
      res.status(400).json({
        ok: false,
        error: 'Handle must be 3–20 characters (letters, numbers, underscores only).',
      });
      return;
    }

    const handleTaken = await UserModel.exists({
      _id: { $ne: userId },
      handle: cleanHandle,
    });
    if (handleTaken) {
      res.status(409).json({ ok: false, error: `@${cleanHandle} is already taken.` });
      return;
    }

    // Filter to valid existing target ObjectIds (excluding self)
    const rawFollows: string[] = Array.isArray(followUserIds) ? followUserIds : [];
    const candidateIds = Array.from(new Set(rawFollows)).filter(
      (id) => typeof id === 'string' && id !== userId && Types.ObjectId.isValid(id)
    );

    const existingTargets =
      candidateIds.length > 0
        ? await UserModel.find({ _id: { $in: candidateIds } }).select('_id handle')
        : [];
    const validTargetObjectIds = existingTargets.map((doc) => doc._id);

    const updatedUser = await UserModel.findByIdAndUpdate(
      userId,
      {
        $set: {
          name: cleanName.slice(0, 50),
          handle: cleanHandle,
          bio: cleanBio,
          onboarded: true,
        },
        ...(validTargetObjectIds.length > 0
          ? { $addToSet: { following: { $each: validTargetObjectIds } } }
          : {}),
      },
      { new: true }
    );

    if (!updatedUser) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }

    if (validTargetObjectIds.length > 0) {
      await UserModel.updateMany(
        { _id: { $in: validTargetObjectIds } },
        { $addToSet: { followers: updatedUser._id } }
      );
    }
    await cacheDel(
      CACHE_KEYS.profile(updatedUser.handle),
      ...existingTargets.map((doc) => CACHE_KEYS.profile(doc.handle))
    );
    res.status(200).json({
      ok: true,
      user: toPublicUser(updatedUser),
    });
  } catch (err) {
    next(err);
  }
}