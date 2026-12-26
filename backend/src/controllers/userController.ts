import { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { UserModel, toPublicUser } from '../models/User';
import { NotificationModel } from '../models/Notification';
import { AuthRequest } from '../middleware/auth';
import { CACHE_KEYS, CACHE_TTL, cacheDel, cacheGet, cacheSet } from '../config/redis';
import { PublicUser } from '../types';

// GET /api/users
export async function getAllUsers(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const docs = await UserModel.find().sort({ isAI: -1, createdAt: 1 });
    res.status(200).json({ ok: true, users: docs.map(toPublicUser) });
  } catch (err) {
    next(err);
  }
}

// GET /api/users/:handle
// GET /api/users/:handle (Redis Cache-Aside, 60s TTL)
export async function getUserByHandle(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cleanHandle = String(req.params.handle ?? '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');

    const cacheKey = CACHE_KEYS.profile(cleanHandle);
    const cached = await cacheGet<PublicUser>(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.status(200).json({ ok: true, user: cached });
      return;
    }

    const user = await UserModel.findOne({ handle: cleanHandle });
    if (!user) {
      res.status(404).json({ ok: false, error: `User @${cleanHandle} not found.` });
      return;
    }

    const publicUser = toPublicUser(user);
    await cacheSet(cacheKey, publicUser, CACHE_TTL.profileSeconds);

    res.setHeader('X-Cache', 'MISS');
    res.status(200).json({ ok: true, user: publicUser });
  } catch (err) {
    next(err);
  }
}

// PUT /api/users/profile (Protected)
export async function updateProfile(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, bio } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';

    if (!cleanName) {
      res.status(400).json({ ok: false, error: 'Display name cannot be empty.' });
      return;
    }

    const updateFields: { name: string; bio?: string } = {
      name: cleanName.slice(0, 50),
    };
    if (typeof bio === 'string') {
      updateFields.bio = bio.trim().slice(0, 160);
    }

    const updatedUser = await UserModel.findByIdAndUpdate(
      req.userId,
      { $set: updateFields },
      { new: true }
    );

    if (!updatedUser) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }
    await cacheDel(CACHE_KEYS.profile(updatedUser.handle));
    res.status(200).json({ ok: true, user: toPublicUser(updatedUser) });
  } catch (err) {
    next(err);
  }
}

// POST /api/users/:id/follow (Protected)
export async function toggleFollow(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const currentUserId = req.userId!;
    const targetId = String(req.params.id ?? '');

    if (!Types.ObjectId.isValid(targetId)) {
      res.status(404).json({ ok: false, error: 'Target user not found.' });
      return;
    }

    if (currentUserId === targetId) {
      res.status(400).json({ ok: false, error: 'You cannot follow yourself.' });
      return;
    }

    const [currentUser, targetUser] = await Promise.all([
      UserModel.findById(currentUserId),
      UserModel.findById(targetId),
    ]);

    if (!currentUser) {
      res.status(404).json({ ok: false, error: 'Current user not found.' });
      return;
    }
    if (!targetUser) {
      res.status(404).json({ ok: false, error: 'Target user not found.' });
      return;
    }

    const alreadyFollowing = currentUser.following.some((id) =>
      id.equals(targetUser._id)
    );

    const [updatedCurrent, updatedTarget] = await Promise.all([
      UserModel.findByIdAndUpdate(
        currentUser._id,
        alreadyFollowing
          ? { $pull: { following: targetUser._id } }
          : { $addToSet: { following: targetUser._id } },
        { new: true }
      ),
      UserModel.findByIdAndUpdate(
        targetUser._id,
        alreadyFollowing
          ? { $pull: { followers: currentUser._id } }
          : { $addToSet: { followers: currentUser._id } },
        { new: true }
      ),
    ]);

    if (!alreadyFollowing) {
      await NotificationModel.create({
        recipientId: targetUser._id,
        actorId: currentUser._id,
        type: 'follow',
        read: false,
      });
    }
    await cacheDel(
      CACHE_KEYS.profile(updatedCurrent!.handle),
      CACHE_KEYS.profile(updatedTarget!.handle)
    );
    res.status(200).json({
      ok: true,
      following: !alreadyFollowing,
      currentUser: toPublicUser(updatedCurrent!),
      targetUser: toPublicUser(updatedTarget!),
    });
  } catch (err) {
    next(err);
  }
}