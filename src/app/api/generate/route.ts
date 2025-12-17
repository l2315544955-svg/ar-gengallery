import { NextResponse } from 'next/server';
import { generateModelFromPrompt } from '@/lib/tripo';

export async function POST(request: Request) {
  try {
    const { prompt } = await request.json();

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    console.log(`Received generation request for prompt: "${prompt}"`);

    const modelUrl = await generateModelFromPrompt(prompt);

    return NextResponse.json({ modelUrl });

  } catch (error) {
    console.error('API Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ error: 'Failed to generate model', details: errorMessage }, { status: 500 });
  }
}
