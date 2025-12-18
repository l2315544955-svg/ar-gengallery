import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const apiKey = process.env.TRIPO_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing TRIPO_API_KEY" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const { prompt } = body || {};

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // 1. Construct V2 Payload (no draft wrapper)
    const payload = {
      type: 'text_to_model',
      prompt: prompt,
      model_version: 'v2.0-20240919',
    } as const;

    console.log("🚀 Final Corrected Payload:", JSON.stringify(payload));

    // 2. Call API
    const response = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    // 3. Handle Response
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
      console.error("❌ Tripo Error Detail:", JSON.stringify(data ?? { raw: fallbackText }, null, 2));
      const message = (data && (data.message || data?.error?.message)) || fallbackText || "Tripo API Error";
      return NextResponse.json(
        { error: message },
        { status: response.status }
      );
    }

    console.log("✅ Task Created:", data);
    return NextResponse.json(data);
  } catch (error) {
    console.error("❌ Server Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
