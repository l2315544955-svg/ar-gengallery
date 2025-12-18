'use client'

import { useState, useRef } from 'react'
import clsx from 'clsx';

interface ModelGeneratorProps {
  onModelGenerated: (url: string) => void;
  onLoadingChange?: (loading: boolean) => void;
}

export default function ModelGenerator({ onModelGenerated, onLoadingChange }: ModelGeneratorProps) {
  const [activeTab, setActiveTab] = useState<'generate' | 'upload'>('generate');
  const [prompt, setPrompt] = useState('a gold ring with a diamond');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGenerateSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    const cleanedPrompt = (prompt || '').trim();
    if (!cleanedPrompt) {
      setError('Please enter a description');
      if (typeof window !== 'undefined') {
        window.alert('Please enter a description');
      }
      return;
    }

    setLoading(true);
    setError(null);
    onLoadingChange?.(true);

    try {
      // Step A: Start generation and fetch task_id
      console.log('Sending prompt:', cleanedPrompt);
      const startResp = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleanedPrompt }),
      });

      let startData: any = null;
      if (!startResp.ok) {
        try {
          startData = await startResp.json();
        } catch {
          try { startData = await startResp.text(); } catch {}
        }
        const message = (startData && (startData.error || startData.message || startData.details)) || 'Failed to start generation.';
        throw new Error(message);
      }

      try {
        startData = await startResp.json();
      } catch {
        throw new Error('Invalid response from /api/generate');
      }

      const taskId: string | undefined = startData?.data?.task_id || startData?.task_id;
      if (!taskId) {
        console.warn('Unexpected /api/generate response:', startData);
        throw new Error('No task_id returned from generation API');
      }

      // Step B: Polling loop for status
      const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
      let attempt = 0;
      const maxAttempts = 120; // ~4 minutes at 2s interval

      while (true) {
        attempt += 1;
        await delay(2000);

        const statusResp = await fetch(`/api/check-task?id=${encodeURIComponent(taskId)}`);
        let statusData: any = null;
        try {
          statusData = await statusResp.json();
        } catch {
          // if cannot parse JSON, break with error
          const txt = await statusResp.text().catch(() => '');
          throw new Error(txt || 'Failed to parse status response');
        }

        // Compatible with both { code, data: {...} } and flat response
        const status = statusData?.data?.status || statusData?.status;

        if (status === 'queued' || status === 'running') {
          // Update button text via loading state; UI shows 'Generating...'
          continue;
        }

        if (status === 'success') {
          // Try multiple possible locations for the model URL
          const url =
            statusData?.data?.output?.model ||
            statusData?.data?.output?.pbr_model ||
            statusData?.data?.result?.model?.url ||
            statusData?.data?.result?.pbr_model?.url ||
            statusData?.output?.model ||
            statusData?.output?.pbr_model ||
            statusData?.result?.model?.url ||
            statusData?.result?.pbr_model?.url ||
            '';

          if (!url) {
            console.warn('Success without model URL. Full payload:', statusData);
            throw new Error('Generation succeeded but no model URL returned');
          }

          onModelGenerated(url);
          break;
        }

        if (status === 'failed' || status === 'cancelled' || status === 'canceled' || status === 'error') {
          const msg = statusData?.data?.message || statusData?.message || 'Generation failed';
          throw new Error(msg);
        }

        // Safety stop
        if (attempt >= maxAttempts) {
          throw new Error('Generation timed out. Please try again later.');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Generation failed: ${msg}`);
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 50 * 1024 * 1024) {
      setError('File size must be under 50MB.');
      return;
    }
    const blobUrl = URL.createObjectURL(file);
    onModelGenerated(blobUrl);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleActionButtonClick = () => {
    if (activeTab === 'generate') {
      handleGenerateSubmit(new Event('submit') as any);
    } else {
      fileInputRef.current?.click();
    }
  }

  const TabButton = ({ tabName, label }: { tabName: 'generate' | 'upload'; label: string }) => (
    <button
      onClick={() => setActiveTab(tabName)}
      className={clsx(
        'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
        {
          'bg-white text-black': activeTab === tabName,
          'text-white/70 hover:bg-white/10': activeTab !== tabName,
        }
      )}
    >
      {label}
    </button>
  );

  return (
    <div className='fixed bottom-5 left-1/2 -translate-x-1/2 z-10 w-full max-w-lg'>
      <div className='flex items-center gap-2 p-2 backdrop-blur-xl bg-black/30 border border-white/20 rounded-2xl shadow-2xl'>
        {/* Tabs */}
        <div className='flex items-center bg-black/20 p-1 rounded-xl'>
          <TabButton tabName='generate' label='AI Gen' />
          <TabButton tabName='upload' label='Upload' />
        </div>

        {/* Input / Dropzone */}
        <div className='flex-grow' onClick={activeTab === 'upload' ? () => fileInputRef.current?.click() : undefined}>
          {activeTab === 'generate' ? (
            <input
              id='prompt-input'
              type='text'
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerateSubmit(e as any)}
              placeholder='Describe your jewelry design...'
              disabled={loading}
              className='w-full h-full bg-transparent text-white placeholder-white/50 px-3 py-2 outline-none'
            />
          ) : (
            <div className='flex items-center justify-center w-full h-10 cursor-pointer'>
              <input ref={fileInputRef} type='file' accept='.glb,.gltf' className='hidden' onChange={handleFileChange} />
              <p className='text-white/50 text-sm'>Click to select .glb/.gltf file</p>
            </div>
          )}
        </div>

        {/* Action Button */}
        <button 
          onClick={handleActionButtonClick}
          disabled={loading || (activeTab === 'generate' && !prompt.trim())}
          className='w-24 h-10 flex items-center justify-center rounded-xl font-bold text-black bg-amber-500 hover:bg-amber-400 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors'
        >
          {loading ? (
            'Generating...'
          ) : activeTab === 'generate' ? (
            'Generate'
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
          )}
        </button>
      </div>
      {error && <p className='text-red-400 mt-2 text-sm text-center'>{error}</p>}
    </div>
  );
}
