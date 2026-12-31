import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as getHealth } from './health/route';
import { POST as postParseNote } from './route';

describe('/api/parse-note route handler', () => {
  it('rejects oversized notes and disallowed origins', async () => {
    const badOriginReq = new NextRequest('http://localhost:3000/api/parse-note', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        note: 'Zaika good',
        todayIso: '2026-12-31',
        collectionNames: ['Restaurants'],
      }),
    });

    const originRes = await postParseNote(badOriginReq);
    expect(originRes.status).toBe(403);

    const oversizedReq = new NextRequest('http://localhost:3000/api/parse-note', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        note: 'x'.repeat(2500),
        todayIso: '2026-12-31',
        collectionNames: ['Restaurants'],
      }),
    });

    const sizeRes = await postParseNote(oversizedReq);
    expect(sizeRes.status).toBe(400);
  });

  it('returns 503 parser_unconfigured cleanly when GEMINI_API_KEY is absent', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const req = new NextRequest('http://localhost:3000/api/parse-note', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        note: 'Zaika butter chicken great 600 for two',
        todayIso: '2026-12-31',
        collectionNames: ['Restaurants'],
      }),
    });

    const res = await postParseNote(req);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('parser_unconfigured');

    const healthRes = await getHealth();
    const health = (await healthRes.json()) as { ok: boolean; configured: boolean };
    expect(health.configured).toBe(false);
    expect(health.ok).toBe(false);

    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
