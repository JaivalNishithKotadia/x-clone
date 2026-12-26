# X Clone with @grok AI

A Twitter/X style mobile app built with React Native (Expo) and an Express + TypeScript backend. Users can sign up, create posts, follow accounts, search hashtags, and tag AI bots (`@grok`, `@gemini`, `@groq`, `@openrouter`) directly inside posts and reply threads.

## Features
- **Auth & Onboarding:** Sign up, login with JWT + AsyncStorage session persistence, and a 2-step onboarding flow to pick a handle and follow accounts.
- **Feed & Interactions:** For you / Following tabs, 280-char posts, replies, likes, reposts, bookmarks, view counts, and deleting your own posts.
- **Explore, Notifications & Profile:** Trending hashtags, search for posts and users, notifications tab with unread count, and editable user profiles.
- **Backend & Caching:** MongoDB Atlas (Mongoose) for storage, Redis (`ioredis`) for caching feeds/trends/profiles and rate limiting.
- **Multi-LLM AI Replies:** Mention `@gemini`, `@groq`, or `@openrouter` directly, or mention `@grok` to auto-pick a model based on your question. AI replies remember earlier messages in the thread even if you switch models.

## Tech Stack
- **Frontend:** React Native, Expo, TypeScript, React Navigation, AsyncStorage
- **Backend:** Node.js, Express, TypeScript, Mongoose (MongoDB Atlas), ioredis (Redis), bcryptjs, jsonwebtoken
- **AI APIs:** Google Gemini, Groq, OpenRouter

## How to Run Locally

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env