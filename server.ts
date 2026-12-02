import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  generateAssetBatch,
  generateStyleRecipesBatch,
  interpretPackRequest,
  refineResourcePack,
  repairResourcePack,
} from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use('/api', (req: Request, res: Response, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'narutx-web' });
  });

  app.post('/api/pack/interpret', async (req: Request, res: Response) => {
    try {
      if (!req.body || !req.body.prompt) {
        res.status(400).json({ error: 'Invalid interpret payload.' });
        return;
      }
      const interpretation = await interpretPackRequest(req.body);
      res.json(interpretation);
    } catch (err: unknown) {
      const errorObj = err as Error & { statusCode?: number; status?: number };
      const msg = errorObj?.message || 'Failed to interpret resource pack request.';
      const status =
        errorObj?.statusCode ||
        errorObj?.status ||
        (/429|RESOURCE_EXHAUSTED/i.test(msg) ? 429 : 500);
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/pack/generate-style-recipes', async (req: Request, res: Response) => {
    try {
      if (!req.body || !Array.isArray(req.body.groups)) {
        res.status(400).json({ error: 'Invalid style recipes payload.' });
        return;
      }
      const result = await generateStyleRecipesBatch(req.body);
      res.json(result);
    } catch (err: unknown) {
      const errorObj = err as Error & { statusCode?: number; status?: number };
      const msg = errorObj?.message || 'Failed to generate style recipes.';
      const status =
        errorObj?.statusCode ||
        errorObj?.status ||
        (/429|RESOURCE_EXHAUSTED/i.test(msg) ? 429 : 500);
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/pack/generate-assets', async (req: Request, res: Response) => {
    try {
      if (!req.body || !Array.isArray(req.body.items)) {
        res.status(400).json({ error: 'Invalid asset generation payload.' });
        return;
      }
      const result = await generateAssetBatch(req.body);
      res.json(result);
    } catch (err: unknown) {
      const errorObj = err as Error & { statusCode?: number; status?: number };
      const msg = errorObj?.message || 'Failed to generate assets.';
      const status =
        errorObj?.statusCode ||
        errorObj?.status ||
        (/429|RESOURCE_EXHAUSTED/i.test(msg) ? 429 : 500);
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/pack/refine', async (req: Request, res: Response) => {
    try {
      if (!req.body || !req.body.instruction) {
        res.status(400).json({ error: 'Refinement instruction is required.' });
        return;
      }
      const result = await refineResourcePack(req.body);
      res.json(result);
    } catch (err: unknown) {
      const errorObj = err as Error & { statusCode?: number; status?: number };
      const msg = errorObj?.message || 'Failed to refine resource pack.';
      const status =
        errorObj?.statusCode ||
        errorObj?.status ||
        (/429|RESOURCE_EXHAUSTED/i.test(msg) ? 429 : 500);
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/pack/repair', async (req: Request, res: Response) => {
    try {
      if (!req.body || !Array.isArray(req.body.errors)) {
        res.status(400).json({ error: 'Repair payload is invalid.' });
        return;
      }
      const result = await repairResourcePack(req.body);
      res.json(result);
    } catch (err: unknown) {
      const errorObj = err as Error & { statusCode?: number; status?: number };
      const msg = errorObj?.message || 'Failed to repair pack assets.';
      const status = errorObj?.statusCode || errorObj?.status || 500;
      res.status(status).json({ error: msg });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NARUTX web server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
