import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const taskId = searchParams.get('id');
  const apiKey = process.env.TRIPO_API_KEY;

  if (!taskId || !apiKey) {
    return NextResponse.json({ error: 'Missing ID or Key' }, { status: 400 });
  }

  try {
    const response = await fetch(`https://api.tripo3d.ai/v2/openapi/task/${encodeURIComponent(taskId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    let data: any = null;
    let fallbackText: string | undefined;
    try {
      data = await response.json();
    } catch {
      try {
        fallbackText = await response.text();
      } catch {}
    }

    if (!response.ok) {
      console.error('❌ Tripo Status Error:', JSON.stringify(data ?? { raw: fallbackText }, null, 2));
      return NextResponse.json(
        { error: data?.message || data?.error?.message || fallbackText || 'Failed to check status' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('❌ Status Check Exception:', error);
    return NextResponse.json({ error: 'Failed to check status' }, { status: 500 });
  }
}

