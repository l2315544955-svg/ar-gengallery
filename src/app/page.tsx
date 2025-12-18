'use client'

import { useState, useEffect, useRef } from 'react'
import ARView from '@/components/canvas/ARView'
import Model from '@/components/canvas/Model'
import ModelGenerator from '@/components/dom/ModelGenerator'
import { AnimatePresence, motion } from 'framer-motion'
import ResultCard from '@/components/dom/ResultCard'
import DesignAnalyzer from '@/components/dom/DesignAnalyzer'
import PinchFeedback from '@/components/dom/PinchFeedback'
import HandCursor from '@/components/canvas/HandCursor'
import GlobalGestureClick from '@/components/dom/GlobalGestureClick'
import CameraPreview from '@/components/dom/CameraPreview'

import { OrbitControls, Grid } from '@react-three/drei'
import { useHandGesture } from '@/hooks/useHandGesture'
import { analyzeImage } from '@/app/actions/analyze-model'
import DownloadButton from '@/components/dom/DownloadButton'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAppStore } from '@/store/useAppStore'
import LoadingOverlay from '@/components/dom/LoadingOverlay'

// The main AR application, now as a self-contained component
const ARApp = () => {
  const [modelUrl, setModelUrl] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const { left, right } = useHandGesture()

  // Use global state for analysis status
  const isAnalyzing = useAppStore((state) => state.isAnalyzing)
  const setIsAnalyzing = useAppStore((state) => state.setIsAnalyzing)

  const [analysisResult, setAnalysisResult] = useState<string | null>(null)
  const [isCameraVisible, setIsCameraVisible] = useState(true)

  const [triggerProgress, setTriggerProgress] = useState(0)
  const [isCooldown, setIsCooldown] = useState(false)
  const [triggerPosition, setTriggerPosition] = useState<{ x: number; y: number } | null>(null)

  const triggerTimerRef = useRef<NodeJS.Timeout | null>(null)
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null)
  const triggerStartTimeRef = useRef<number | null>(null)
  const animationFrameRef = useRef<number | null>(null)

  const handleAnalyze = async () => {
    if (isAnalyzing) return

    setIsAnalyzing(true)
    setAnalysisResult(null)

    // 使用全局状态获取截图
    const image = useAppStore.getState().getSnapshot()
    
    // 验证截图
    console.log('Snapshot taken, length:', image?.length)
    
    if (!image) {
      console.error('Failed to take snapshot')
      setAnalysisResult('Failed to capture the design. Please try again.')
      setIsAnalyzing(false)
      return
    }

    try {
      const result = await analyzeImage(image)
      // 冒烟测试：弹窗展示 JSON（可按需注释）
      if (typeof window !== 'undefined') {
        alert(JSON.stringify(result, null, 2))
      }
      // 显示到 ResultCard（中文字段 + 设计说明/故事背景）
      const formatted = `标题：${result.title}\n材质：${result.material}\n风格：${result.style}\n设计说明：${result.designNotes}\n故事背景：${result.story}\n描述：${result.description}`
      setAnalysisResult(formatted)
    } catch (error) {
      console.error(error)
      setAnalysisResult('Failed to analyze the design. Please check your AIZNT API configuration and console for errors.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  useEffect(() => {
    return () => {
      if (triggerTimerRef.current) clearTimeout(triggerTimerRef.current)
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current)
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current)
    }
  }, [])

  useEffect(() => {
    if (isAnalyzing || isCooldown) {
      return
    }

    // 左手捏合3秒触发分析
    if (left.gesture === 'PINCH' && left.landmarks) {
      if (triggerTimerRef.current === null) {
        triggerStartTimeRef.current = Date.now()

        const updateProgress = () => {
          if (triggerStartTimeRef.current && left.landmarks) {
            const elapsedTime = Date.now() - triggerStartTimeRef.current
            const progress = Math.min(elapsedTime / 3000, 1) // 改为3秒
            setTriggerProgress(progress)

            const indexTip = left.landmarks[8]
            setTriggerPosition({ x: indexTip.x * window.innerWidth, y: indexTip.y * window.innerHeight })

            if (progress < 1) {
              animationFrameRef.current = requestAnimationFrame(updateProgress)
            }
          }
        }
        animationFrameRef.current = requestAnimationFrame(updateProgress)

        triggerTimerRef.current = setTimeout(() => {
          handleAnalyze()

          if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current)
          setTriggerProgress(0)
          triggerTimerRef.current = null
          triggerStartTimeRef.current = null

          setIsCooldown(true)
          cooldownTimerRef.current = setTimeout(() => {
            setIsCooldown(false)
          }, 5000)
        }, 3000) // 改为3秒
      }
    } else {
      if (triggerTimerRef.current) {
        clearTimeout(triggerTimerRef.current)
        triggerTimerRef.current = null
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
      triggerStartTimeRef.current = null
      setTriggerProgress(0)
    }
  }, [left.gesture, left.landmarks, isAnalyzing, isCooldown])

  return (
    <>
      {/* 全局手势点击功能 - 左手食指与大拇指捏合触发点击 */}
      <GlobalGestureClick landmarks={left.landmarks} gesture={left.gesture} />
      
      <ModelGenerator
        onModelGenerated={(originalUrl) => {
          const finalUrl = originalUrl.startsWith('blob:')
            ? originalUrl
            : (originalUrl.startsWith('/api/proxy?')
                ? originalUrl
                : `/api/proxy?url=${encodeURIComponent(originalUrl)}`)
          setModelUrl(finalUrl)
        }}
        onLoadingChange={setIsGenerating}
      />
      
      {/* 加载动画覆盖层 */}
      <LoadingOverlay isLoading={isGenerating} hasModel={!!modelUrl} />
      <div className="fixed right-5 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-4">
        <DesignAnalyzer onAnalyze={handleAnalyze} loading={isAnalyzing} />
        <DownloadButton modelUrl={modelUrl} />
      </div>

      <PinchFeedback progress={triggerProgress} position={triggerPosition} />

      <AnimatePresence>
        {analysisResult && (
          <ResultCard title='设计分析' content={analysisResult} onClose={() => setAnalysisResult(null)} />
        )}
      </AnimatePresence>

      {/* 摄像头预览窗口 */}
      <CameraPreview 
        isVisible={isCameraVisible} 
        onToggle={() => setIsCameraVisible(!isCameraVisible)} 
      />

      <ARView>
        {modelUrl && (
          <Model url={modelUrl} leftHand={left} rightHand={right} />
        )}
        <HandCursor landmarks={left.landmarks} gesture={left.gesture} />
      </ARView>
    </>
  )
}

// Landing page background grid (infinite forward flow)
const AnimatedGrid = () => {
  const gridRef = useRef<THREE.Object3D>(null!)
  useFrame((_, delta) => {
    if (!gridRef.current) return
    gridRef.current.position.z = (gridRef.current.position.z + delta * 2) % 5
  })
  return (
    <Grid
      ref={gridRef}
      position={[0, -3.5, 0]}
      args={[100, 100]}
      cellSize={0.5}
      cellThickness={1}
      cellColor={'#6f6f6f'}
      sectionSize={2.5}
      sectionThickness={1.5}
      sectionColor={'#00f0ff'}
      fadeDistance={25}
      fadeStrength={1}
      infiniteGrid
    />
  )
}

// Simple animated text (with optional fadeOut)
const AnimatedText = ({ text, className, fadeOut = false }: { text: string; className?: string; fadeOut?: boolean }) => {
  const letters = Array.from(text)

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.05, delayChildren: 0.2 },
    },
  }

  const letterVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: 'spring', damping: 12, stiffness: 200 },
    },
  }

  return (
    <motion.div
      className={className}
      style={{ display: 'flex' }}
      variants={containerVariants}
      initial='hidden'
      animate={fadeOut ? 'hidden' : 'visible'}
      transition={{ duration: 0.6 }}
    >
      {letters.map((letter, index) => (
        <motion.span
          key={index}
          variants={letterVariants}
          whileHover={{ y: -5, scale: 1.1, transition: { type: 'spring', damping: 10, stiffness: 300 } }}
          style={{ display: 'inline-block' }}
        >
          {letter === ' ' ? '\u00A0' : letter}
        </motion.span>
      ))}
    </motion.div>
  )
}

// The main page component that handles the switch between Landing and AR App
export default function HomePage() {
  const [hasEntered, setHasEntered] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)

  // Simplified transition: fade UI, then mount AR after 600ms
  useEffect(() => {
    if (!isTransitioning) return
    const t = setTimeout(() => setHasEntered(true), 600)
    return () => clearTimeout(t)
  }, [isTransitioning])

  return (
    <div className="relative w-screen h-screen bg-black">
      <AnimatePresence>
        {!hasEntered && (
          <>
            {/* Landing Page Background Canvas */}
            <motion.div
              className="absolute inset-0 z-0"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              <Canvas camera={{ position: [0, 0, 8] }}>
                <AnimatedGrid />
              </Canvas>
            </motion.div>

            {/* Landing Page UI */}
            <motion.div
              className="absolute inset-0 z-10 flex flex-col items-center justify-center"
              initial={{ opacity: 1 }}
              animate={{ opacity: isTransitioning ? 0 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <AnimatedText
                text='AR Exhibition Hall'
                className='text-7xl md:text-9xl font-black uppercase bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-500'
                fadeOut={isTransitioning}
              />
              <AnimatedText
                text='Virtual Exhibition & Intelligent Analysis'
                className='mt-4 text-md text-gray-300 uppercase tracking-[0.5em]'
                fadeOut={isTransitioning}
              />
              <motion.button
                onClick={() => setIsTransitioning(true)}
                className="mt-16 px-10 py-4 border border-cyan-400 text-cyan-400 rounded-full text-xl font-bold bg-black bg-opacity-20 backdrop-blur-sm transition-all duration-300 hover:bg-cyan-400 hover:text-black hover:shadow-lg hover:shadow-cyan-400/50"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                disabled={isTransitioning}
              >
                Enter Experience
              </motion.button>
              
              {/* 作者标识 */}
              <motion.div
                className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-gray-400 text-sm tracking-wider"
                initial={{ opacity: 0 }}
                animate={{ opacity: isTransitioning ? 0 : 1 }}
                transition={{ delay: 1, duration: 0.5 }}
              >
                亿思AI·智空创想
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {hasEntered && <ARApp />}
    </div>
  )
}
