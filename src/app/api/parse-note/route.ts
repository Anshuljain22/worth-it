import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_GEMINI_MODEL, parseNoteWithGemini } from '@/lib/parser/geminiParser';
import {
  checkAndConsumeQuota,
  validateParserOrigin,
  verifyTurnstileToken,
} from '@/lib/parser/rateLimit';
import { MAX_NOTE_LENGTH, parseNoteRequestSchema } from '@/lib/parser/schema';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return req.headers.get('x-real-ip') || 'unknown';
}

function getAllowedOrigins(req: NextRequest): string[] {
  const configured = (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (configured.length > 0) return configured;

  const host = req.headers.get('host');
  if (!host) return [];
  return [`https://${host}`, `http://${host}`];
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && !validateParserOrigin(origin, getAllowedOrigins(req))) {
    return NextResponse.json({ error: 'forbidden_origin' }, { status: 403 });
  }

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > MAX_NOTE_LENGTH * 4) {
    return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsedInput = parseNoteRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const ip = getClientIp(req);
  const turnstileOk = await verifyTurnstileToken(
    parsedInput.data.turnstileToken,
    process.env.TURNSTILE_SECRET_KEY,
    ip,
  );
  if (!turnstileOk) {
    return NextResponse.json({ error: 'turnstile_failed' }, { status: 403 });
  }

  const deviceToken = req.headers.get('x-device-token') ?? 'anon';
  const quota = await checkAndConsumeQuota(
    { ip, deviceToken },
    {
      upstashUrl: process.env.UPSTASH_REDIS_REST_URL,
      upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN,
      killSwitch: process.env.PARSER_KILL_SWITCH === 'true',
      dailyCap: Number(process.env.PARSER_DAILY_CAP ?? '250'),
      monthlyCap: Number(process.env.PARSER_MONTHLY_CAP ?? '5000'),
    },
  );

  if (!quota.allowed) {
    const status =
      quota.reason === 'rate_limited_ip' || quota.reason === 'rate_limited_device' ? 429 : 503;
    return NextResponse.json({ error: quota.reason ?? 'quota_exceeded' }, { status });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'parser_unconfigured' }, { status: 503 });
  }

  try {
    const result = await parseNoteWithGemini(
      {
        note: parsedInput.data.note,
        todayIso: parsedInput.data.todayIso,
        defaultArea: parsedInput.data.defaultArea,
        defaultCurrency: parsedInput.data.defaultCurrency,
        collectionNames: parsedInput.data.collectionNames,
      },
      apiKey,
      process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    );
    return NextResponse.json(result, { status: 200 });
  } catch {
    // Log only non-PII status code on failure; never log note text
    console.error('parse_note_upstream_error');
    return NextResponse.json({ error: 'upstream_parse_failed' }, { status: 502 });
  }
}
