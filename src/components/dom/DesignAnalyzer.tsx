'use client'

import clsx from 'clsx';

interface DesignAnalyzerProps {
  onAnalyze: () => void;
  loading: boolean;
}

export default function DesignAnalyzer({ onAnalyze, loading }: DesignAnalyzerProps) {
  return (
    <button
      onClick={onAnalyze}
      disabled={loading}
      className={clsx(
        
        'w-16 h-16 rounded-full flex items-center justify-center',
        'backdrop-blur-xl bg-black/30 border border-white/20 shadow-2xl',
        'transition-all duration-300 group',
        'hover:ring-2 hover:ring-white/50 hover:scale-105',
        'disabled:cursor-not-allowed'
      )}
      aria-label="Analyze Design"
    >
      {loading ? (
        <div className='w-7 h-7 border-2 border-white/50 border-t-white rounded-full animate-spin' />
      ) : (
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          className="h-8 w-8 text-white/80 group-hover:text-white transition-colors" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.5 3.5c1.667-1.667 4.333-1.667 6 0 1.667 1.667 1.667 4.333 0 6-1.667 1.667-4.333 1.667-6 0-1.667-1.667-1.667-4.333 0-6zM14.5 14.5c1.667-1.667 4.333-1.667 6 0 1.667 1.667 1.667 4.333 0 6-1.667 1.667-4.333 1.667-6 0-1.667-1.667-1.667-4.333 0-6zM3.5 9.5c-1.667 1.667-1.667 4.333 0 6 1.667 1.667 4.333 1.667 6 0 1.667-1.667 1.667-4.333 0-6-1.667-1.667-4.333-1.667-6 0z" />
        </svg>
      )}
    </button>
  )
}
