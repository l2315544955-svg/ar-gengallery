import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'URL parameter is required' }, { status: 400 });
  }

  try {
    const response = await fetch(url);

    if (!response.ok) {
      return NextResponse.json({ error: `Failed to fetch from external URL: ${response.statusText}` }, { status: response.status });
    }

    // Get the raw body as a ReadableStream
    const body = response.body;
    
    // Get the original Content-Type, default to model/gltf-binary if not present
    const contentType = response.headers.get('Content-Type') || 'model/gltf-binary';

    // Return a new response, streaming the body and preserving the Content-Type
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
      },
    });

  } catch (error) {
    console.error('Proxy Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ error: 'Failed to proxy request', details: errorMessage }, { status: 500 });
  }
}

