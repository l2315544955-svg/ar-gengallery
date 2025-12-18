'use client'

import { useState } from 'react'
import clsx from 'clsx'

interface DownloadButtonProps {
  modelUrl: string | null
}

export default function DownloadButton({ modelUrl }: DownloadButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false)



  const handleDownload = async () => {
    if (!modelUrl || isDownloading) return

    setIsDownloading(true)
    try {
      // Determine the correct URL to fetch from. Use proxy only for remote URLs.
      // 防止重复代理：若已是 /api/proxy? 开头则直接使用；否则仅对 http/https 包装一次代理
      const fetchUrl = modelUrl.startsWith('blob:')
        ? modelUrl
        : (modelUrl.startsWith('/api/proxy?')
            ? modelUrl
            : `/api/proxy?url=${encodeURIComponent(modelUrl)}`)

      const response = await fetch(fetchUrl)
      if (!response.ok) {
        throw new Error(`Failed to fetch model: ${response.statusText}`)
      }
      const blob = await response.blob()

      const blobUrl = window.URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = blobUrl
      link.download = 'my-ai-jewelry.glb'
      document.body.appendChild(link)
      link.click()

      document.body.removeChild(link)
      window.URL.revokeObjectURL(blobUrl)
    } catch (error) {
      console.error('Download failed:', error)
      // You could add a user-facing error state here
    } finally {
      setIsDownloading(false)
    }
  }

  if (!modelUrl) {
    return null
  }

  return (
    <button
      onClick={handleDownload}
      disabled={isDownloading}
      className={clsx(
        'w-16 h-16 rounded-full flex items-center justify-center',
        'backdrop-blur-xl bg-black/30 border border-white/20 shadow-2xl',
        'transition-all duration-300 group',
        'hover:ring-2 hover:ring-white/50 hover:scale-105',
        'disabled:cursor-not-allowed disabled:opacity-50'
      )}
      aria-label="Download Model"
    >
      {isDownloading ? (
        <div className='w-7 h-7 border-2 border-white/50 border-t-white rounded-full animate-spin' />
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-8 w-8 text-white/80 group-hover:text-white transition-colors"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4 4m0 0l-4-4m4 4V4" />
        </svg>
      )}
    </button>
  )
}
