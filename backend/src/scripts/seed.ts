import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { UserDocument, UserModel } from '../models/User';
import { PostDocument, PostModel } from '../models/Post';
import { NotificationModel } from '../models/Notification';
import { AIMessageMeta, NotificationType } from '../types';

dotenv.config();

const minsAgo = (mins: number) => new Date(Date.now() - mins * 60 * 1000);

const SEED_USERS = [
  {
    username: 'grok',
    handle: 'grok',
    name: 'Grok AI',
    bio: 'Tag @grok in any post or reply and I will pick the best AI model to answer.',
    avatarColor: '#0F1419',
    isAI: true,
    createdAt: new Date('2025-11-01T00:00:00.000Z'),
  },
  {
    username: 'gemini',
    handle: 'gemini',
    name: 'Gemini',
    bio: 'Google Gemini bot. Tag @gemini for explanations and coding help.',
    avatarColor: '#1D9BF0',
    isAI: true,
    createdAt: new Date('2025-11-01T00:00:00.000Z'),
  },
  {
    username: 'groq',
    handle: 'groq',
    name: 'Groq',
    bio: 'Fast Groq AI replies. Tag @groq for quick answers.',
    avatarColor: '#F55036',
    isAI: true,
    createdAt: new Date('2025-11-01T00:00:00.000Z'),
  },
  {
    username: 'openrouter',
    handle: 'openrouter',
    name: 'OpenRouter',
    bio: 'Tag @openrouter to ask free open-source models.',
    avatarColor: '#6E56CF',
    isAI: true,
    createdAt: new Date('2025-11-01T00:00:00.000Z'),
  },
  {
    username: 'aarav',
    handle: 'aarav_builds',
    name: 'Aarav Mehta',
    bio: 'CS student learning React Native and backend dev. Drinking too much coffee.',
    avatarColor: '#00BA7C',
    isAI: false,
    createdAt: new Date('2026-01-14T10:00:00.000Z'),
  },
  {
    username: 'campus',
    handle: 'campus_wire',
    name: 'Campus Wire',
    bio: 'Hackathons, coding club updates, and late night hostel stories.',
    avatarColor: '#7856FF',
    isAI: false,
    createdAt: new Date('2025-08-20T08:30:00.000Z'),
  },
  {
    username: 'techpulse',
    handle: 'tech_pulse',
    name: 'Tech Pulse',
    bio: 'Daily updates on AI, JavaScript, and cool developer tools.',
    avatarColor: '#FF7A00',
    isAI: false,
    createdAt: new Date('2025-05-05T12:00:00.000Z'),
  },
  {
    username: 'meera',
    handle: 'meera_ui',
    name: 'Meera Nair',
    bio: 'Designing clean mobile apps and light mode interfaces.',
    avatarColor: '#F91880',
    isAI: false,
    createdAt: new Date('2026-03-10T09:15:00.000Z'),
  },
];

const SEED_FOLLOWS: [string, string][] = [
  ['aarav_builds', 'grok'],
  ['aarav_builds', 'gemini'],
  ['aarav_builds', 'groq'],
  ['aarav_builds', 'campus_wire'],
  ['aarav_builds', 'tech_pulse'],
  ['campus_wire', 'grok'],
  ['campus_wire', 'openrouter'],
  ['campus_wire', 'aarav_builds'],
  ['tech_pulse', 'gemini'],
  ['tech_pulse', 'aarav_builds'],
  ['meera_ui', 'grok'],
  ['meera_ui', 'aarav_builds'],
  ['meera_ui', 'campus_wire'],
];

interface SeedPost {
  key: string;
  authorHandle: string;
  text: string;
  parentKey?: string;
  likeHandles?: string[];
  repostHandles?: string[];
  bookmarkHandles?: string[];
  views: number;
  hashtags: string[];
  mentions: string[];
  aiMeta?: AIMessageMeta;
  isPending?: boolean;
  minsAgoVal: number;
}

const SEED_POSTS: SeedPost[] = [
  {
    key: 'p1',
    authorHandle: 'aarav_builds',
    text: 'Finally got my first React Native app running on my phone with Expo Go! Light mode actually looks super clean. #ReactNative #CodingLife',
    likeHandles: ['meera_ui', 'campus_wire'],
    repostHandles: ['campus_wire'],
    bookmarkHandles: ['meera_ui'],
    views: 142,
    hashtags: ['reactnative', 'codinglife'],
    mentions: [],
    minsAgoVal: 180,
  },
  {
    key: 'p2',
    authorHandle: 'campus_wire',
    text: 'Spent 2 hours wondering why localhost was not working on my phone before realizing I had to use my laptop Wi-Fi IP lol #NodeJS #WebDev',
    likeHandles: ['aarav_builds', 'tech_pulse', 'meera_ui'],
    repostHandles: ['aarav_builds'],
    bookmarkHandles: ['aarav_builds'],
    views: 318,
    hashtags: ['nodejs', 'webdev'],
    mentions: [],
    minsAgoVal: 140,
  },
  {
    key: 'p3',
    authorHandle: 'aarav_builds',
    text: 'Hey @grok what is the main difference between SQL and MongoDB in 2 lines?',
    likeHandles: ['campus_wire'],
    views: 95,
    hashtags: [],
    mentions: ['grok'],
    minsAgoVal: 110,
  },
  {
    key: 'p4',
    authorHandle: 'grok',
    text: '@aarav_builds SQL stores data in fixed tables with rows and columns and uses joins to connect them. MongoDB stores flexible JSON-like documents, which makes changing your data structure easier.',
    parentKey: 'p3',
    likeHandles: ['aarav_builds', 'campus_wire', 'tech_pulse'],
    bookmarkHandles: ['aarav_builds'],
    views: 89,
    hashtags: [],
    mentions: ['aarav_builds'],
    aiMeta: {
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      routedByGrok: true,
      taskType: 'factual',
      tokens: 74,
      latencyMs: 620,
    },
    minsAgoVal: 109,
  },
  {
    key: 'p5',
    authorHandle: 'tech_pulse',
    text: 'Free tier AI APIs right now are crazy good for college projects. You can hook up multiple models in one evening. #AI #WebDev',
    likeHandles: ['aarav_builds', 'meera_ui'],
    repostHandles: ['aarav_builds'],
    views: 512,
    hashtags: ['ai', 'webdev'],
    mentions: [],
    minsAgoVal: 85,
  },
  {
    key: 'p6',
    authorHandle: 'meera_ui',
    text: 'Simple mobile UI always wins: clean white background, 4 bottom tabs, and a clear compose button. No need to overcomplicate it. #ReactNative',
    likeHandles: ['aarav_builds', 'campus_wire'],
    bookmarkHandles: ['aarav_builds'],
    views: 204,
    hashtags: ['reactnative'],
    mentions: [],
    minsAgoVal: 60,
  },
  {
    key: 'p7',
    authorHandle: 'campus_wire',
    text: 'Quick question @groq why do apps put Redis in front of MongoDB? #NodeJS',
    likeHandles: ['aarav_builds'],
    views: 77,
    hashtags: ['nodejs'],
    mentions: ['groq'],
    minsAgoVal: 45,
  },
  {
    key: 'p8',
    authorHandle: 'groq',
    text: '@campus_wire Redis keeps frequently requested data like feeds and trends in RAM so responses are super fast, reducing load on MongoDB.',
    parentKey: 'p7',
    likeHandles: ['campus_wire', 'aarav_builds'],
    views: 64,
    hashtags: [],
    mentions: ['campus_wire'],
    aiMeta: {
      provider: 'groq',
      model: 'openai/gpt-oss-20b',
      routedByGrok: false,
      tokens: 46,
      latencyMs: 210,
    },
    minsAgoVal: 44,
  },
  {
    key: 'p9',
    authorHandle: 'tech_pulse',
    text: 'Friendly reminder to double check your .gitignore before pushing to GitHub so your .env keys stay safe. #CodingLife',
    likeHandles: ['aarav_builds', 'campus_wire', 'meera_ui'],
    repostHandles: ['meera_ui'],
    bookmarkHandles: ['campus_wire'],
    views: 410,
    hashtags: ['codinglife'],
    mentions: [],
    minsAgoVal: 20,
  },
  {
    key: 'p_new_1',
    authorHandle: 'campus_wire',
    text: 'Who else is still awake fixing bugs at 1 AM? Drop what you are working on below. #CodingLife',
    likeHandles: ['meera_ui'],
    views: 19,
    hashtags: ['codinglife'],
    mentions: [],
    isPending: true,
    minsAgoVal: 2,
  },
  {
    key: 'p_new_2',
    authorHandle: 'tech_pulse',
    text: 'Just finished testing MongoDB Atlas with Express and TypeScript. Everything actually works on the first try today! #NodeJS',
    likeHandles: ['aarav_builds'],
    views: 31,
    hashtags: ['nodejs'],
    mentions: [],
    isPending: true,
    minsAgoVal: 1,
  },
];

const SEED_NOTIFICATIONS: {
  recipientHandle: string;
  actorHandle: string;
  type: NotificationType;
  postKey?: string;
  message?: string;
  read: boolean;
  minsAgoVal: number;
}[] = [
  {
    recipientHandle: 'aarav_builds',
    actorHandle: 'grok',
    type: 'ai_reply',
    postKey: 'p4',
    message: 'Replied to your post',
    read: false,
    minsAgoVal: 109,
  },
  {
    recipientHandle: 'aarav_builds',
    actorHandle: 'meera_ui',
    type: 'like',
    postKey: 'p1',
    read: false,
    minsAgoVal: 90,
  },
  {
    recipientHandle: 'aarav_builds',
    actorHandle: 'campus_wire',
    type: 'repost',
    postKey: 'p1',
    read: true,
    minsAgoVal: 75,
  },
  {
    recipientHandle: 'aarav_builds',
    actorHandle: 'tech_pulse',
    type: 'follow',
    read: true,
    minsAgoVal: 50,
  },
];

async function runSeed() {
  await connectDatabase();

  const passwordHash = await bcrypt.hash('password123', 10);
  const usersByHandle = new Map<string, UserDocument>();

  // Create users if they don't already exist
  for (const item of SEED_USERS) {
    let user = await UserModel.findOne({ handle: item.handle });
    if (!user) {
      user = await UserModel.create({
        username: item.username,
        passwordHash: item.isAI ? undefined : passwordHash,
        handle: item.handle,
        name: item.name,
        bio: item.bio,
        avatarColor: item.avatarColor,
        isAI: item.isAI,
        followers: [],
        following: [],
        onboarded: true,
        createdAt: item.createdAt,
      });
    }
    usersByHandle.set(item.handle, user);
  }

  // Add follows without duplicating
  for (const [fromHandle, toHandle] of SEED_FOLLOWS) {
    const follower = usersByHandle.get(fromHandle);
    const target = usersByHandle.get(toHandle);
    if (!follower || !target) continue;

    if (!follower.following.some((id) => id.equals(target._id))) {
      follower.following.push(target._id);
      await follower.save();
    }
    if (!target.followers.some((id) => id.equals(follower._id))) {
      target.followers.push(follower._id);
      await target.save();
    }
  }

  const getIds = (handles: string[] = []): Types.ObjectId[] =>
    handles
      .map((h) => usersByHandle.get(h)?._id)
      .filter((id): id is Types.ObjectId => Boolean(id));

  // Create posts if not already in DB
  const postsByKey = new Map<string, PostDocument>();

  for (const item of SEED_POSTS) {
    const author = usersByHandle.get(item.authorHandle);
    if (!author) continue;

    let post = await PostModel.findOne({ authorId: author._id, text: item.text });
    if (!post) {
      const parentPost = item.parentKey ? postsByKey.get(item.parentKey) : null;
      post = await PostModel.create({
        authorId: author._id,
        text: item.text,
        parentPostId: parentPost ? parentPost._id : null,
        repostOf: null,
        likes: getIds(item.likeHandles),
        reposts: getIds(item.repostHandles),
        bookmarks: getIds(item.bookmarkHandles),
        views: item.views,
        hashtags: item.hashtags,
        mentions: item.mentions,
        aiMeta: item.aiMeta || null,
        isPending: Boolean(item.isPending),
        createdAt: minsAgo(item.minsAgoVal),
      });
    }

    postsByKey.set(item.key, post);
  }

  // Create sample notifications if not already present
  for (const item of SEED_NOTIFICATIONS) {
    const recipient = usersByHandle.get(item.recipientHandle);
    const actor = usersByHandle.get(item.actorHandle);
    if (!recipient || !actor) continue;

    const linkedPost = item.postKey ? postsByKey.get(item.postKey) : null;
    const exists = await NotificationModel.findOne({
      recipientId: recipient._id,
      actorId: actor._id,
      type: item.type,
      postId: linkedPost ? linkedPost._id : null,
    });

    if (!exists) {
      await NotificationModel.create({
        recipientId: recipient._id,
        actorId: actor._id,
        type: item.type,
        postId: linkedPost ? linkedPost._id : null,
        message: item.message,
        read: item.read,
        createdAt: minsAgo(item.minsAgoVal),
      });
    }
  }

  console.log('Seed done!');
  console.log('Users:', await UserModel.countDocuments());
  console.log('Posts:', await PostModel.countDocuments());
  console.log('Notifications:', await NotificationModel.countDocuments());

  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error('Seed error:', err);
  await disconnectDatabase();
  process.exit(1);
});