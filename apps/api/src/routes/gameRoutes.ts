import { Router, type Request, type Response } from 'express';
import { GameEngine } from '../game/GameEngine.js';

function getSessionId(req: Request): string | undefined {
  const headerId = req.header('x-session-id');
  if (headerId && headerId.trim().length > 0) return headerId.trim();

  const queryId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
  if (queryId && queryId.trim().length > 0) return queryId.trim();

  return undefined;
}

export function createGameRouter(engine: GameEngine): Router {
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Slot-game Init endpoint
  router.get('/init', (req: Request, res: Response) => {
    res.json(engine.getInitData(getSessionId(req)));
  });

  router.get('/wheel', (req: Request, res: Response) => {
    res.json(engine.getInitData(getSessionId(req)));
  });

  // Slot-game Spin round endpoint
  router.post('/round/spin', (req: Request, res: Response) => {
    res.json(engine.playRound(getSessionId(req)));
  });

  router.post('/game/spin', (req: Request, res: Response) => {
    res.json(engine.playRound(getSessionId(req)));
  });

  router.get('/game', (req: Request, res: Response) => {
    const result = engine.playRound(getSessionId(req));
    if (req.query.format === 'index') {
      res.json(result.spins[0].sectorIdx);
      return;
    }
    res.json(result);
  });

  router.post('/round/reset', (req: Request, res: Response) => {
    res.json(engine.resetSession(getSessionId(req)));
  });

  router.post('/game/reset', (req: Request, res: Response) => {
    res.json(engine.resetSession(getSessionId(req)));
  });

  return router;
}
