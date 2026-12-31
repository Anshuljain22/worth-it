export interface QuotaCheckInput {
  ip: string;
  deviceToken: string;
  now?: Date;
}

export interface QuotaConfig {
  upstashUrl?: string;
  upstashToken?: string;
  killSwitch?: boolean;
  dailyCap?: number;
  monthlyCap?: number;
  ipPerMinuteCap?: number;
  devicePerMinuteCap?: number;
  fetchImpl?: typeof fetch;
}

export interface QuotaResult {
  allowed: boolean;
  reason?:
    | 'kill_switch'
    | 'daily_budget_exceeded'
    | 'monthly_budget_exceeded'
    | 'rate_limited_ip'
    | 'rate_limited_device'
    | 'rate_store_unavailable';
}

export function validateParserOrigin(origin: string | null, allowedOrigins: string[]): boolean {
  if (allowedOrigins.length === 0) return true;
  if (!origin) return false;
  return allowedOrigins.includes(origin);
}

export async function verifyTurnstileToken(
  token: string | undefined,
  secretKey: string | undefined,
  ip: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!secretKey) return true; // Turnstile not configured in local dev
  if (!token) return false;

  const body = new URLSearchParams({
    secret: secretKey,
    response: token,
    remoteip: ip,
  });

  const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { success?: boolean };
  return data.success === true;
}

export async function checkAndConsumeQuota(
  input: QuotaCheckInput,
  config: QuotaConfig,
): Promise<QuotaResult> {
  if (config.killSwitch) {
    return { allowed: false, reason: 'kill_switch' };
  }

  if (!config.upstashUrl || !config.upstashToken) {
    // Allow local dev without Redis while still supporting budget checks when configured
    return { allowed: true };
  }

  const now = input.now ?? new Date();
  const minuteBucket = now.toISOString().slice(0, 16);
  const dayBucket = now.toISOString().slice(0, 10);
  const monthBucket = now.toISOString().slice(0, 7);

  const ipKey = `rl:ip:${input.ip}:${minuteBucket}`;
  const devKey = `rl:dev:${input.deviceToken || 'anon'}:${minuteBucket}`;
  const dayKey = `budget:day:${dayBucket}`;
  const monthKey = `budget:month:${monthBucket}`;

  const fetchImpl = config.fetchImpl ?? fetch;
  const pipeline = [
    ['INCR', ipKey],
    ['INCR', devKey],
    ['INCR', dayKey],
    ['INCR', monthKey],
    ['EXPIRE', ipKey, 120],
    ['EXPIRE', devKey, 120],
    ['EXPIRE', dayKey, 172800],
    ['EXPIRE', monthKey, 2764800],
  ];

  const res = await fetchImpl(`${config.upstashUrl.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${config.upstashToken}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(pipeline),
  });

  if (!res.ok) {
    return { allowed: false, reason: 'rate_store_unavailable' };
  }

  const results = (await res.json()) as Array<{ result?: number }>;
  const ipCount = Number(results[0]?.result ?? 0);
  const devCount = Number(results[1]?.result ?? 0);
  const dayCount = Number(results[2]?.result ?? 0);
  const monthCount = Number(results[3]?.result ?? 0);

  if (dayCount > (config.dailyCap ?? 250)) {
    return { allowed: false, reason: 'daily_budget_exceeded' };
  }
  if (monthCount > (config.monthlyCap ?? 5000)) {
    return { allowed: false, reason: 'monthly_budget_exceeded' };
  }
  if (ipCount > (config.ipPerMinuteCap ?? 10)) {
    return { allowed: false, reason: 'rate_limited_ip' };
  }
  if (devCount > (config.devicePerMinuteCap ?? 15)) {
    return { allowed: false, reason: 'rate_limited_device' };
  }

  return { allowed: true };
}
