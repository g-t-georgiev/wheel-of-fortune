import type { AddressInfo } from 'node:net';
import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { GameEngine, type InitResponseData, type SpinResponseData } from '@wheel/shared';
import { createGameRouter } from '../../apps/api/src/routes/gameRoutes';

describe('API HTTP routes integration', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', createGameRouter(new GameEngine()));

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves /api/health, /api/init, /api/round/spin, and /api/round/reset with session continuity', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);

    const initRes = await fetch(`${baseUrl}/api/init`);
    expect(initRes.status).toBe(200);
    const initPayload = (await initRes.json()) as InitResponseData;
    expect(initPayload.sectors).toHaveLength(16);
    expect(initPayload.cycleLength).toBe(10);

    const sessionId = initPayload.sessionId;
    const spinRes = await fetch(`${baseUrl}/api/round/spin`, {
      method: 'POST',
      headers: { 'x-session-id': sessionId },
    });
    expect(spinRes.status).toBe(200);
    const spinPayload = (await spinRes.json()) as SpinResponseData;
    expect(spinPayload.sessionId).toBe(sessionId);
    expect(spinPayload.spins.length).toBeGreaterThanOrEqual(1);
    expect(spinPayload.cycleSpinIndex).toBe(1);

    const resetRes = await fetch(`${baseUrl}/api/round/reset`, {
      method: 'POST',
      headers: { 'x-session-id': sessionId },
    });
    expect(resetRes.status).toBe(200);
    const resetPayload = (await resetRes.json()) as InitResponseData;
    expect(resetPayload.balance).toBe(0);
    expect(resetPayload.cycleSpinIndex).toBe(0);
    expect(resetPayload.history).toHaveLength(0);
  });
});
