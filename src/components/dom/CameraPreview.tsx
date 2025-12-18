'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface CameraPreviewProps {
  isVisible?: boolean
  onToggle?: () => void
}

const CameraPreview = ({ isVisible = true, onToggle }: CameraPreviewProps) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isHovered, setIsHovered] = useState(false)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    const setupCamera = async () => {
      // 只在可见时启动摄像头
      if (!isVisible) return

      try {
        // 如果已经有流,先停止
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop())
        }

        // 获取新的摄像头流
        const stream = await navigator.mediaDevices.getUserMedia({ video: true })
        streamRef.current = stream
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (err) {
        console.error('Error accessing camera:', err)
      }
    }

    setupCamera()

    return () => {
      // 清理摄像头流
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [isVisible]) // 依赖 isVisible,当可见性改变时重新初始化

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, x: 20, y: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, x: 20, y: 20 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className='fixed bottom-5 right-5 w-48 h-36 bg-gray-900/50 rounded-xl overflow-hidden shadow-2xl border border-white/20 backdrop-blur-md z-40'
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className='w-full h-full object-cover scale-x-[-1]' // Mirror the video
            />
            <div className='absolute inset-0 border border-white/10 rounded-xl pointer-events-none' />
            <p className='absolute top-1 left-2 text-xs text-white/70 font-semibold'>摄像头</p>
            
            {/* 关闭按钮 */}
            <AnimatePresence>
              {isHovered && onToggle && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  onClick={onToggle}
                  className='absolute top-1 right-1 w-6 h-6 bg-red-500/80 hover:bg-red-600 rounded-full flex items-center justify-center text-white text-xs font-bold transition-colors'
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  ×
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 显示按钮 - 当摄像头窗口隐藏时显示 */}
      <AnimatePresence>
        {!isVisible && onToggle && (
          <motion.button
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            onClick={onToggle}
            className='fixed bottom-5 right-5 w-12 h-12 bg-cyan-500/80 hover:bg-cyan-600 rounded-full flex items-center justify-center shadow-lg shadow-cyan-500/50 border border-cyan-400/50 backdrop-blur-sm z-40 transition-colors'
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            title='显示摄像头'
          >
            <svg
              xmlns='http://www.w3.org/2000/svg'
              className='w-6 h-6 text-white'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
              />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  )
}

export default CameraPreview
