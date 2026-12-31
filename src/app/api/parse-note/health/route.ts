import { NextResponse } from 'next/server';

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY);
  const killSwitch = process.env.PARSER_KILL_SWITCH === 'true';

  return NextResponse.json(
    {
      ok: configured && !killSwitch,
      configured,
      killSwitch,
    },
    { status: 200 },
  );
}
