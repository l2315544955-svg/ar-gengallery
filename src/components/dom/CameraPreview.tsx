'use client'

import { useEffect, useRef } from 'react'

const CameraPreview = () => {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let stream: MediaStream | null = null

    const setupCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (err) {
        console.error('Error accessing camera:', err)
      }
    }

    setupCamera()

    return () => {
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  return (
    <div className='fixed bottom-5 right-5 w-48 h-36 bg-gray-900/50 rounded-xl overflow-hidden shadow-2xl border border-white/20 backdrop-blur-md z-40'>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className='w-full h-full object-cover scale-x-[-1]' // Mirror the video
      />
      <div className='absolute inset-0 border border-white/10 rounded-xl pointer-events-none' />
      <p className='absolute top-1 left-2 text-xs text-white/70 font-semibold'>CAM</p>
    </div>
  )
}

export default CameraPreview
