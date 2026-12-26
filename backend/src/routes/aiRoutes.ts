import { Request, Response, Router } from 'express';
import { AIProvider } from '../types';
import { requireAuth } from '../middleware/auth';
import { postCreateLimiter } from '../middleware/rateLimiter';
import { generateAIReply, getProvidersStatus } from '../services/aiService';

const router = Router();
const VALID_HANDLES: AIProvider[] = ['grok', 'gemini', 'groq', 'openrouter'];

router.get('/status', (_req: Request, res: Response) => {
  const providers = getProvidersStatus();
  const configuredCount = providers.filter((p) => p.configured).length;

  res.json({
    ok: true,
    grokAutoRouterReady: configuredCount > 0,
    configuredCount,
    providers,
  });
});

router.post('/test', requireAuth, postCreateLimiter, async (req: Request, res: Response) => {
  try {
    const { handle = 'grok', prompt } = req.body || {};
    const cleanHandle = String(handle).trim().toLowerCase().replace(/^@/, '') as AIProvider;

    if (!VALID_HANDLES.includes(cleanHandle)) {
      res.status(400).json({ ok: false, error: 'Invalid AI handle.' });
      return;
    }

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ ok: false, error: 'Prompt is required.' });
      return;
    }

    const output = await generateAIReply({
      requestedHandle: cleanHandle,
      prompt: prompt.trim(),
    });

    res.json({ ok: true, requestedHandle: cleanHandle, ...output });
  } catch (err: any) {
    res.status(502).json({ ok: false, error: err.message || 'AI request failed.' });
  }
});

export default router;