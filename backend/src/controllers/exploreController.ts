import { NextFunction, Request, Response } from 'express';
import { UserModel, toPublicUser } from '../models/User';
import { PostModel, toPublicPost } from '../models/Post';
import { BASE_TRENDS, TODAY_NEWS } from '../config/exploreData';
import { CACHE_KEYS, CACHE_TTL, cacheGet, cacheSet } from '../config/redis';
import { NewsItem, TrendItem } from '../types';

export async function getTrendsAndNews(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cached = await cacheGet<{ trends: TrendItem[]; news: NewsItem[] }>(
      CACHE_KEYS.trends
    );
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json({ ok: true, ...cached });
      return;
    }

    // count hashtags from posts in a simple loop
    const counts: Record<string, number> = {};
    for (const t of BASE_TRENDS) {
      counts[t.hashtag.toLowerCase()] = t.postCount;
    }

    const posts = await PostModel.find({ isPending: false });
    for (const post of posts) {
      for (const tag of post.hashtags) {
        const key = `#${tag.toLowerCase()}`;
        counts[key] = (counts[key] || 0) + 1;
      }
    }

    const trends: TrendItem[] = Object.entries(counts)
      .map(([tagLower, postCount], idx) => {
        const existing = BASE_TRENDS.find(
          (t) => t.hashtag.toLowerCase() === tagLower
        );
        return {
          id: existing ? existing.id : `trend_${idx}`,
          category: existing ? existing.category : 'Trending',
          hashtag: existing ? existing.hashtag : `#${tagLower.slice(1)}`,
          postCount,
        };
      })
      .sort((a, b) => b.postCount - a.postCount)
      .slice(0, 8);

    const payload = { trends, news: TODAY_NEWS };
    await cacheSet(CACHE_KEYS.trends, payload, CACHE_TTL.trendsSeconds);

    res.setHeader('X-Cache', 'MISS');
    res.json({ ok: true, ...payload });
  } catch (err) {
    next(err);
  }
}

export async function searchAll(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.json({ ok: true, query: '', posts: [], users: [] });
      return;
    }

    const cleanTag = query.replace(/^#/, '');
    const cleanHandle = query.replace(/^[@#]/, '');

    const matchingUsers = await UserModel.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { handle: { $regex: cleanHandle, $options: 'i' } },
        { bio: { $regex: query, $options: 'i' } },
      ],
    }).limit(30);

    const userIds = matchingUsers.map((u) => u._id);

    const matchingPosts = await PostModel.find({
      isPending: false,
      repostOf: null,
      $or: [
        { text: { $regex: query, $options: 'i' } },
        { hashtags: { $regex: cleanTag, $options: 'i' } },
        { mentions: { $regex: cleanHandle, $options: 'i' } },
        ...(userIds.length > 0 ? [{ authorId: { $in: userIds } }] : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      ok: true,
      query,
      posts: matchingPosts.map(toPublicPost),
      users: matchingUsers.map(toPublicUser),
    });
  } catch (err) {
    next(err);
  }
}