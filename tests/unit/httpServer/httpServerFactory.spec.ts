import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { httpServerFactory } from '@src/httpServer/httpServerFactory';
import { buildLogger } from '@tests/fixtures';

describe('httpServerFactory', () => {
  const runPgDump = vi.fn(() => true);
  const runCreate = vi.fn(() => true);
  let server: Server;

  const post = async (path: string, body: object = {}): Promise<Response> =>
    fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
      method: 'POST',
      headers: [['Content-Type', 'application/json']],
      body: JSON.stringify(body),
    });

  beforeEach(async () => {
    vi.clearAllMocks();
    const app = httpServerFactory(await buildLogger(), { runPgDump, runCreate });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  describe('POST /create', () => {
    it.each([
      ['/create', false],
      ['/create?history=false', false],
      ['/create?history=true', true],
    ])('triggers create for %s with history %s', async (path, history) => {
      const response = await post(path);

      expect(response.status).toBe(202);
      expect(runCreate).toHaveBeenCalledWith(undefined, history);
    });

    it('combines the history query param with a stateSource body', async () => {
      const response = await post('/create?history=true', { stateSource: '12' });

      expect(response.status).toBe(202);
      expect(runCreate).toHaveBeenCalledWith('12', true);
    });

    it.each(['/create?history=yes', '/create?history=', '/create?history=true&history=true'])('rejects %s', async (path) => {
      const response = await post(path);

      expect(response.status).toBe(400);
      expect(runCreate).not.toHaveBeenCalled();
    });
  });
});
