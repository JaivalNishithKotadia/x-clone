import { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { UserModel } from '../models/User';
import { PostDocument, PostModel, toPublicPost } from '../models/Post';
import { NotificationModel } from '../models/Notification';
import { CACHE_KEYS, CACHE_TTL, cacheDel, cacheGet, cacheSet } from '../config/redis';
import { AIProvider, Post } from '../types';
import { AuthRequest } from '../middleware/auth';
import { extractHashtags, extractMentions } from '../utils/helpers';
import {
  buildThreadHistory,
  cleanPromptForAI,
  formatAIReplyText,
  generateAIReply,
} from '../services/aiService';

const AI_HANDLES: AIProvider[] = ['grok', 'gemini', 'groq', 'openrouter'];

async function resolveOriginalPost(postId: string): Promise<PostDocument | null> {
  if (!Types.ObjectId.isValid(postId)) return null;
  const found = await PostModel.findById(postId);
  if (!found) return null;
  if (found.repostOf) {
    return PostModel.findById(found.repostOf);
  }
  return found;
}

export async function getPosts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorId =
      typeof req.query.authorId === 'string' ? req.query.authorId : undefined;
    const parentPostId =
      typeof req.query.parentPostId === 'string'
        ? req.query.parentPostId
        : undefined;

    const isGlobalFeed = !authorId && !parentPostId;

    if (isGlobalFeed) {
      const cached = await cacheGet<{
        posts: Post[];
        pendingPosts: Post[];
        pendingCount: number;
      }>(CACHE_KEYS.globalFeed);

      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        res.json({ ok: true, ...cached });
        return;
      }
    }

    const filter: any = { isPending: false };

    if (authorId) {
      if (!Types.ObjectId.isValid(authorId)) {
        res.json({ ok: true, posts: [], pendingPosts: [], pendingCount: 0 });
        return;
      }
      filter.authorId = new Types.ObjectId(authorId);
    }

    if (parentPostId) {
      if (!Types.ObjectId.isValid(parentPostId)) {
        res.json({ ok: true, posts: [], pendingPosts: [], pendingCount: 0 });
        return;
      }
      filter.parentPostId = new Types.ObjectId(parentPostId);
    }

    const activeDocs = await PostModel.find(filter).sort({ createdAt: -1 });
    const pendingDocs = await PostModel.find({ isPending: true }).sort({
      createdAt: -1,
    });

    const payload = {
      posts: activeDocs.map(toPublicPost),
      pendingPosts: pendingDocs.map(toPublicPost),
      pendingCount: pendingDocs.length,
    };

    if (isGlobalFeed) {
      await cacheSet(CACHE_KEYS.globalFeed, payload, CACHE_TTL.globalFeedSeconds);
      res.setHeader('X-Cache', 'MISS');
    }

    res.json({ ok: true, ...payload });
  } catch (err) {
    next(err);
  }
}

export async function getFollowingFeed(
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

    const feedDocs = await PostModel.find({
      isPending: false,
      parentPostId: null,
      authorId: { $in: [user._id, ...user.following] },
    }).sort({ createdAt: -1 });

    res.json({ ok: true, posts: feedDocs.map(toPublicPost) });
  } catch (err) {
    next(err);
  }
}

export async function getBookmarks(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const docs = await PostModel.find({
      isPending: false,
      repostOf: null,
      bookmarks: new Types.ObjectId(req.userId!),
    }).sort({ createdAt: -1 });

    res.json({ ok: true, posts: docs.map(toPublicPost) });
  } catch (err) {
    next(err);
  }
}

export async function flushPendingPosts(
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const pendingDocs = await PostModel.find({ isPending: true }).sort({
      createdAt: -1,
    });

    if (pendingDocs.length > 0) {
      await PostModel.updateMany(
        { _id: { $in: pendingDocs.map((d) => d._id) } },
        { $set: { isPending: false } }
      );
      await cacheDel(CACHE_KEYS.globalFeed, CACHE_KEYS.trends);
    }

    res.json({
      ok: true,
      addedCount: pendingDocs.length,
      addedPosts: pendingDocs.map(toPublicPost),
      pendingCount: 0,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPostById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const post = await resolveOriginalPost(String(req.params.id || ''));
    if (!post) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    const replyDocs = await PostModel.find({
      isPending: false,
      parentPostId: post._id,
    }).sort({ createdAt: 1 });

    res.json({
      ok: true,
      post: toPublicPost(post),
      replies: replyDocs.map(toPublicPost),
    });
  } catch (err) {
    next(err);
  }
}

export async function createPost(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const currentUser = await UserModel.findById(req.userId);
    if (!currentUser) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }

    const { text, parentPostId } = req.body || {};
    const trimmed = typeof text === 'string' ? text.trim() : '';

    if (!trimmed) {
      res.status(400).json({ ok: false, error: 'Post cannot be empty.' });
      return;
    }
    if (trimmed.length > 280) {
      res.status(400).json({ ok: false, error: 'Post must be 280 characters or less.' });
      return;
    }

    let parentPost: PostDocument | null = null;
    if (typeof parentPostId === 'string' && parentPostId.trim()) {
      parentPost = await resolveOriginalPost(parentPostId.trim());
      if (!parentPost) {
        res.status(404).json({ ok: false, error: 'Parent post not found.' });
        return;
      }
    }

    const hashtags = extractHashtags(trimmed);
    const mentions = extractMentions(trimmed);

    const newPost = await PostModel.create({
      authorId: currentUser._id,
      text: trimmed,
      parentPostId: parentPost ? parentPost._id : null,
      repostOf: null,
      likes: [],
      reposts: [],
      bookmarks: [],
      views: 1,
      hashtags,
      mentions,
      isPending: false,
    });

    // notify parent post author on reply
    if (parentPost && !parentPost.authorId.equals(currentUser._id)) {
      await NotificationModel.create({
        recipientId: parentPost.authorId,
        actorId: currentUser._id,
        type: 'reply',
        postId: newPost._id,
        message: trimmed.slice(0, 80),
        read: false,
      });
    }

    // check if an AI handle was tagged
    let aiReplyDoc: PostDocument | null = null;
    let aiError: string | null = null;

    const mentionedAI = mentions.find((m) =>
      AI_HANDLES.includes(m as AIProvider)
    ) as AIProvider | undefined;

    if (mentionedAI) {
      const aiUser = await UserModel.findOne({ handle: mentionedAI, isAI: true });
      if (aiUser) {
        try {
          const history = parentPost
            ? await buildThreadHistory(parentPost, newPost._id)
            : [];
          const prompt = cleanPromptForAI(trimmed, mentionedAI);
          const aiOutput = await generateAIReply({
            requestedHandle: mentionedAI,
            prompt,
            history,
          });

          const replyText = formatAIReplyText(currentUser.handle, aiOutput.text);

          aiReplyDoc = await PostModel.create({
            authorId: aiUser._id,
            text: replyText,
            parentPostId: parentPost ? parentPost._id : newPost._id,
            repostOf: null,
            likes: [],
            reposts: [],
            bookmarks: [],
            views: 1,
            hashtags: extractHashtags(replyText),
            mentions: Array.from(
              new Set([currentUser.handle, ...extractMentions(replyText)])
            ),
            aiMeta: aiOutput.aiMeta,
            isPending: false,
          });

          const noteMsg = aiOutput.aiMeta.routedByGrok
            ? `Auto-routed (${aiOutput.aiMeta.taskType || 'auto'}) → ${aiOutput.aiMeta.model}`
            : `Replied via ${aiOutput.aiMeta.model}`;

          await NotificationModel.create({
            recipientId: currentUser._id,
            actorId: aiUser._id,
            type: 'ai_reply',
            postId: aiReplyDoc._id,
            message: noteMsg,
            read: false,
          });
        } catch (err: any) {
          aiError = err.message || `Could not get reply from @${mentionedAI}`;
          console.log(`AI reply failed for @${mentionedAI}:`, aiError);
        }
      }
    }

    await cacheDel(CACHE_KEYS.globalFeed);
    if (hashtags.length > 0) {
      await cacheDel(CACHE_KEYS.trends);
    }

    res.status(201).json({
      ok: true,
      post: toPublicPost(newPost),
      aiReply: aiReplyDoc ? toPublicPost(aiReplyDoc) : null,
      aiError,
    });
  } catch (err) {
    next(err);
  }
}

export async function deletePost(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const postId = String(req.params.id || '');
    if (!Types.ObjectId.isValid(postId)) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    const target = await PostModel.findById(postId);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    if (target.authorId.toString() !== req.userId) {
      res.status(403).json({ ok: false, error: 'You can only delete your own posts.' });
      return;
    }

    await PostModel.deleteOne({ _id: target._id });
    await PostModel.deleteMany({ repostOf: target._id });

    await cacheDel(CACHE_KEYS.globalFeed);
    if (target.hashtags.length > 0) {
      await cacheDel(CACHE_KEYS.trends);
    }

    res.json({ ok: true, deletedId: postId });
  } catch (err) {
    next(err);
  }
}

export async function toggleLike(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userObjectId = new Types.ObjectId(req.userId!);
    const post = await resolveOriginalPost(String(req.params.id || ''));
    if (!post) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    const alreadyLiked = post.likes.some((id) => id.equals(userObjectId));
    const updatedPost = await PostModel.findByIdAndUpdate(
      post._id,
      alreadyLiked
        ? { $pull: { likes: userObjectId } }
        : { $addToSet: { likes: userObjectId } },
      { new: true }
    );

    if (!alreadyLiked && !post.authorId.equals(userObjectId)) {
      await NotificationModel.create({
        recipientId: post.authorId,
        actorId: userObjectId,
        type: 'like',
        postId: post._id,
        read: false,
      });
    }

    await cacheDel(CACHE_KEYS.globalFeed);
    res.json({ ok: true, liked: !alreadyLiked, post: toPublicPost(updatedPost!) });
  } catch (err) {
    next(err);
  }
}

export async function toggleRepost(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userObjectId = new Types.ObjectId(req.userId!);
    const post = await resolveOriginalPost(String(req.params.id || ''));
    if (!post) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    const alreadyReposted = post.reposts.some((id) => id.equals(userObjectId));
    let repostEntry: PostDocument | null = null;

    const updatedPost = await PostModel.findByIdAndUpdate(
      post._id,
      alreadyReposted
        ? { $pull: { reposts: userObjectId } }
        : { $addToSet: { reposts: userObjectId } },
      { new: true }
    );

    if (alreadyReposted) {
      await PostModel.deleteMany({ repostOf: post._id, authorId: userObjectId });
    } else {
      repostEntry = await PostModel.create({
        authorId: userObjectId,
        text: '',
        parentPostId: null,
        repostOf: post._id,
        likes: [],
        reposts: [],
        bookmarks: [],
        views: 0,
        hashtags: [],
        mentions: [],
        isPending: false,
      });

      if (!post.authorId.equals(userObjectId)) {
        await NotificationModel.create({
          recipientId: post.authorId,
          actorId: userObjectId,
          type: 'repost',
          postId: post._id,
          read: false,
        });
      }
    }

    await cacheDel(CACHE_KEYS.globalFeed);
    res.json({
      ok: true,
      reposted: !alreadyReposted,
      post: toPublicPost(updatedPost!),
      repostEntry: repostEntry ? toPublicPost(repostEntry) : null,
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleBookmark(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userObjectId = new Types.ObjectId(req.userId!);
    const post = await resolveOriginalPost(String(req.params.id || ''));
    if (!post) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    const alreadySaved = post.bookmarks.some((id) => id.equals(userObjectId));
    const updatedPost = await PostModel.findByIdAndUpdate(
      post._id,
      alreadySaved
        ? { $pull: { bookmarks: userObjectId } }
        : { $addToSet: { bookmarks: userObjectId } },
      { new: true }
    );

    await cacheDel(CACHE_KEYS.globalFeed);
    res.json({
      ok: true,
      bookmarked: !alreadySaved,
      post: toPublicPost(updatedPost!),
    });
  } catch (err) {
    next(err);
  }
}

export async function incrementView(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const post = await resolveOriginalPost(String(req.params.id || ''));
    if (!post) {
      res.status(404).json({ ok: false, error: 'Post not found.' });
      return;
    }

    const updated = await PostModel.findByIdAndUpdate(
      post._id,
      { $inc: { views: 1 } },
      { new: true }
    );

    res.json({ ok: true, views: updated?.views || post.views + 1 });
  } catch (err) {
    next(err);
  }
}