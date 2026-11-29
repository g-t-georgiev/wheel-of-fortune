import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GameEngine } from './game/GameEngine.js';
import { createGameRouter } from './routes/gameRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve monorepo root regardless of running from src/ (tsx) or dist/ (node)
function resolveWorkspaceRoot(): string {
  const candidates = [
    path.resolve(__dirname, '../../..'),
    path.resolve(__dirname, '../../../..'),
    process.cwd(),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'apps/web/index.html'))) {
      return candidate;
    }
  }
  return process.cwd();
}

async function bootstrap(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '0.0.0.0';
  const isProd = process.env.NODE_ENV === 'production';

  const workspaceRoot = resolveWorkspaceRoot();
  const webRoot = path.join(workspaceRoot, 'apps/web');
  const webDist = path.join(webRoot, 'dist');

  app.use(express.json());

  const engine = new GameEngine();
  app.use('/api', createGameRouter(engine));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: webRoot,
      configFile: path.join(webRoot, 'vite.config.ts'),
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(webDist));
    app.get('{*splat}', (req: Request, res: Response) => {
      if (req.path.startsWith('/api')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  app.listen(port, host, () => {
    console.log(
      `[wheel-api] Server listening at http://${host}:${port} (${isProd ? 'production' : 'development'})`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[wheel-api] Failed to start server:', err);
  process.exit(1);
});
