'use client'

import { useState, useRef, useEffect } from 'react'
import ARView from '@/components/canvas/ARView'
import Model from '@/components/canvas/Model'
import ModelGenerator from '@/components/dom/ModelGenerator'
import { AnimatePresence } from 'framer-motion'
import ResultCard from '@/components/dom/ResultCard'
import DesignAnalyzer from '@/components/dom/DesignAnalyzer'
import PinchFeedback from '@/components/dom/PinchFeedback'
import CameraPreview from '@/components/dom/CameraPreview'
import HandCursor from '@/components/canvas/HandCursor'
import CanvasSnapshotter, { type SnapshotterRef } from '@/components/canvas/CanvasSnapshotter'
import { OrbitControls } from '@react-three/drei'
import { useHandGesture } from '@/hooks/useHandGesture'
import { analyzeDesign } from '@/app/actions/analyze-design'
import DownloadButton from '@/components/dom/DownloadButton'

export default function HomePage() {
  const [modelUrl, setModelUrl] = useState<string | null>(null)
  const { left, right } = useHandGesture()

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<string | null>(null)
  const snapshotterRef = useRef<SnapshotterRef>(null)

  const [triggerProgress, setTriggerProgress] = useState(0)
  const [isCooldown, setIsCooldown] = useState(false)
  const [triggerPosition, setTriggerPosition] = useState<{ x: number; y: number } | null>(null)

  const triggerTimerRef = useRef<NodeJS.Timeout | null>(null)
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null)
  const triggerStartTimeRef = useRef<number | null>(null)
  const animationFrameRef = useRef<number | null>(null)

  const handleAnalyze = async () => {
    if (!snapshotterRef.current || isAnalyzing) return

    setIsAnalyzing(true)
    setAnalysisResult(null)

    const imageBase64 = snapshotterRef.current.takeSnapshot()

    try {
      const result = await analyzeDesign(imageBase64)
      setAnalysisResult(result)
    } catch (error) {
      console.error(error)
      setAnalysisResult('Failed to analyze the design. Please check your API key and console for errors.')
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

  // Reverted effect to trigger analysis on 'PINCH' gesture hold
  useEffect(() => {
    if (isAnalyzing || isCooldown) {
      return
    }

    // Check for 'PINCH' gesture on the left hand
    if (left.gesture === 'PINCH' && left.landmarks) {
      if (triggerTimerRef.current === null) {
        triggerStartTimeRef.current = Date.now()

        const updateProgress = () => {
          if (triggerStartTimeRef.current && left.landmarks) {
            const elapsedTime = Date.now() - triggerStartTimeRef.current
            const progress = Math.min(elapsedTime / 1500, 1)
            setTriggerProgress(progress)

            // Position the feedback at the index finger tip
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
        }, 1500)
      }
    } else {
      // If gesture is not 'PINCH', reset the trigger timer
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
    <div style={{ width: '100vw', height: '100vh' }}>
      <ModelGenerator
        onModelGenerated={(originalUrl) => {
          const finalUrl = originalUrl.startsWith('blob:')
            ? originalUrl
            : `/api/proxy?url=${encodeURIComponent(originalUrl)}`;
          setModelUrl(finalUrl);
        }}
      />
      {/* Container for side buttons */}
      <div className="fixed right-5 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-4">
        <DesignAnalyzer onAnalyze={handleAnalyze} loading={isAnalyzing} />
        <DownloadButton modelUrl={modelUrl} />
      </div>

      <PinchFeedback progress={triggerProgress} position={triggerPosition} />
      <CameraPreview />

      <AnimatePresence>
        {analysisResult && (
          <ResultCard title='Material Analysis' content={analysisResult} onClose={() => setAnalysisResult(null)} />
        )}
      </AnimatePresence>

      <ARView>
        <CanvasSnapshotter ref={snapshotterRef} />
        {modelUrl ? (
          <Model url={modelUrl} leftHand={left} rightHand={right} />
        ) : (
          <mesh position={[0, 1.5, -2]}>
            <boxGeometry args={[1.5, 1.5, 1.5]} />
            <meshStandardMaterial color='orange' />
          </mesh>
        )}
        <HandCursor landmarks={left.landmarks} />
        <OrbitControls makeDefault autoRotate autoRotateSpeed={0.5} />
      </ARView>
    </div>
  )
}
