import { Types } from 'mongoose';
import { PostDocument, PostModel } from '../models/Post';
import { UserModel } from '../models/User';
import { AIMessageMeta, AIProvider } from '../types';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

type ProviderName = 'gemini' | 'groq' | 'openrouter';

const SYSTEM_PROMPT =
  'You are an AI assistant replying inside an X (Twitter) mobile thread. ' +
  'Keep your reply short, clear, and plain text (under 240 characters when possible, no markdown headers). ' +
  'Use the thread history if provided, even if another AI replied earlier.';

function getApiKey(provider: ProviderName): string {
  if (provider === 'gemini') return (process.env.GEMINI_API_KEY || '').trim();
  if (provider === 'groq') return (process.env.GROQ_API_KEY || '').trim();
  return (process.env.OPENROUTER_API_KEY || '').trim();
}

function getModelName(provider: ProviderName): string {
  if (provider === 'gemini') return (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
  if (provider === 'groq') return (process.env.GROQ_MODEL || 'openai/gpt-oss-20b').trim();
  return (process.env.OPENROUTER_MODEL || 'openrouter/free').trim();
}

function isConfigured(provider: ProviderName): boolean {
  const key = getApiKey(provider);
  return key.length > 0 && !key.startsWith('your_');
}

export function getProvidersStatus() {
  const list: ProviderName[] = ['gemini', 'groq', 'openrouter'];
  return list.map((provider) => ({
    provider,
    configured: isConfigured(provider),
    model: getModelName(provider),
  }));
}

async function callGemini(messages: ChatMessage[]) {
  const apiKey = getApiKey('gemini');
  const model = getModelName('gemini');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const start = Date.now();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 220 },
    }),
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Gemini error (${res.status}): ${data?.error?.message || res.statusText}`);
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p: any) => p.text || '').join('').trim();
  if (!text) throw new Error('Gemini returned empty text');

  return {
    provider: 'gemini' as ProviderName,
    model,
    text,
    tokens: data?.usageMetadata?.totalTokenCount,
    latencyMs: Date.now() - start,
  };
}

async function callOpenAIStyle(provider: 'groq' | 'openrouter', messages: ChatMessage[]) {
  const apiKey = getApiKey(provider);
  const model = getModelName(provider);
  const url =
    provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'http://localhost:4000';
    headers['X-Title'] = 'X-Grok-Clone';
  }

  const start = Date.now();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      temperature: 0.7,
      max_tokens: 220,
    }),
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${provider} error (${res.status}): ${data?.error?.message || res.statusText}`);
  }

  const text = (data?.choices?.[0]?.message?.content || '').trim();
  if (!text) throw new Error(`${provider} returned empty text`);

  return {
    provider,
    model: data?.model || model,
    text,
    tokens: data?.usage?.total_tokens,
    latencyMs: Date.now() - start,
  };
}

function detectTaskType(prompt: string): string {
  const lower = prompt.toLowerCase();

  if (
    /\b(code|bug|debug|error|function|typescript|javascript|python|react|express|mongo|mongodb|redis|sql|api|algorithm|git)\b/.test(lower) ||
    prompt.includes('```')
  ) {
    return 'coding';
  }
  if (/\b(compare|difference|tradeoff|explain why|pros and cons|design|vs\.?)\b/.test(lower)) {
    return 'reasoning';
  }
  if (/\b(poem|haiku|joke|roast|story|caption|funny|creative|tweet)\b/.test(lower)) {
    return 'creative';
  }
  if (prompt.length < 75 || /\b(quick|tldr|define|what is|who is|one sentence)\b/.test(lower)) {
    return 'quick';
  }
  return 'general';
}

function getProviderOrder(handle: AIProvider, taskType: string): ProviderName[] {
  if (handle !== 'grok') {
    if (!isConfigured(handle)) {
      throw new Error(`@${handle} is not configured in backend/.env`);
    }
    return [handle];
  }

  let preferred: ProviderName[] = ['gemini', 'groq', 'openrouter'];
  if (taskType === 'quick') preferred = ['groq', 'gemini', 'openrouter'];
  else if (taskType === 'creative') preferred = ['openrouter', 'gemini', 'groq'];

  const available = preferred.filter((p) => isConfigured(p));
  if (available.length === 0) {
    throw new Error('No AI API keys found in backend/.env');
  }
  return available;
}

export async function generateAIReply(input: {
  requestedHandle: AIProvider;
  prompt: string;
  history?: ChatMessage[];
}) {
  const { requestedHandle, prompt, history = [] } = input;
  const isGrok = requestedHandle === 'grok';
  const taskType = detectTaskType(prompt);
  const providersToTry = getProviderOrder(requestedHandle, taskType);

  const messages: ChatMessage[] = [
    ...history,
    { role: 'user', content: prompt.trim() },
  ];

  const attemptedProviders: ProviderName[] = [];
  const errors: string[] = [];

  for (let i = 0; i < providersToTry.length; i++) {
    const provider = providersToTry[i];
    attemptedProviders.push(provider);

    try {
      const result =
        provider === 'gemini'
          ? await callGemini(messages)
          : await callOpenAIStyle(provider, messages);

      const aiMeta: AIMessageMeta = {
        provider: result.provider,
        model: result.model,
        routedByGrok: isGrok,
        taskType: isGrok ? taskType : undefined,
        tokens: result.tokens,
        latencyMs: result.latencyMs,
      };

      return {
        text: result.text,
        aiMeta,
        attemptedProviders,
        fallbackUsed: i > 0,
      };
    } catch (err: any) {
      errors.push(`${provider}: ${err.message}`);
      console.log(`AI provider ${provider} failed:`, err.message);
    }
  }

  throw new Error(`All AI providers failed (${errors.join(' | ')})`);
}

// load earlier messages in the thread so AI remembers context
export async function buildThreadHistory(
  parentPost: PostDocument,
  excludePostId: Types.ObjectId
): Promise<ChatMessage[]> {
  const chain: PostDocument[] = [parentPost];
  let current: PostDocument | null = parentPost;

  while (current?.parentPostId && chain.length < 8) {
    const parent = await PostModel.findById(current.parentPostId);
    if (!parent) break;
    chain.unshift(parent);
    current = parent;
  }

  const replies = await PostModel.find({
    isPending: false,
    repostOf: null,
    parentPostId: parentPost._id,
    _id: { $ne: excludePostId },
  })
    .sort({ createdAt: 1 })
    .limit(20);

  const seen = new Set<string>();
  const combined: PostDocument[] = [];

  for (const doc of [...chain, ...replies]) {
    const id = doc._id.toString();
    if (!seen.has(id) && doc.text.trim()) {
      seen.add(id);
      combined.push(doc);
    }
  }

  // keep thread prompt short (root post + latest 9 replies)
  const trimmed =
    combined.length > 10 ? [combined[0], ...combined.slice(-9)] : combined;
  if (trimmed.length === 0) return [];

  const authorIds = trimmed.map((d) => d.authorId);
  const authors = await UserModel.find({ _id: { $in: authorIds } });
  const authorMap = new Map(authors.map((u) => [u._id.toString(), u]));

  return trimmed.map((doc) => {
    const author = authorMap.get(doc.authorId.toString());
    if (author?.isAI) {
      return {
        role: 'assistant',
        content: `[@${author.handle}]: ${doc.text.trim()}`,
      };
    }
    return {
      role: 'user',
      content: `[@${author?.handle || 'user'}]: ${doc.text.trim()}`,
    };
  });
}

export function cleanPromptForAI(rawText: string, handle: AIProvider): string {
  const cleaned = rawText
    .replace(new RegExp(`@${handle}\\b`, 'gi'), '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || rawText.trim();
}

export function formatAIReplyText(userHandle: string, rawText: string): string {
  const prefix = `@${userHandle}`;
  let cleaned = rawText.replace(/\r\n/g, '\n').trim();

  if (cleaned.toLowerCase().startsWith(prefix.toLowerCase())) {
    cleaned = cleaned.slice(prefix.length).replace(/^[:,\s-]+/, '').trim();
  }

  const maxLen = 480 - prefix.length - 1;
  if (cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen - 1).trim() + '…';
  }

  return `${prefix} ${cleaned}`;
}