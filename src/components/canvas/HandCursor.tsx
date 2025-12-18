'use client'

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Landmark } from '@mediapipe/tasks-vision'
import * as THREE from 'three'

interface HandCursorProps {
  landmarks: Landmark[] | null
  gesture?: 'IDLE' | 'PINCH' | 'OPEN' | 'FIST' | 'INDEX_POINT'
}

const HandCursor = ({ landmarks, gesture }: HandCursorProps) => {
  const cursorRef = useRef<THREE.Mesh>(null)
  const { viewport } = useThree()

  // Index finger tip is landmark 8
  const indexFingerTip = useMemo(() => 
    landmarks && landmarks.length > 8 ? landmarks[8] : null
  , [landmarks])

  useFrame(() => {
    const shouldShow = gesture === 'INDEX_POINT' && !!indexFingerTip
    if (shouldShow && indexFingerTip && cursorRef.current) {
      // 将归一化坐标转换为世界坐标 (以 z=0 平面为基准)
      const x = (0.5 - indexFingerTip.x) * viewport.width
      const y = -(indexFingerTip.y - 0.5) * viewport.height
      const z = 0

      // 使用平滑插值，减少抖动
      const target = new THREE.Vector3(x, y, z)
      cursorRef.current.position.lerp(target, 0.35)
      cursorRef.current.visible = true
    } else if (cursorRef.current) {
      cursorRef.current.visible = false
    }
  })

  return (
    <mesh ref={cursorRef} visible={false} renderOrder={9999}>
      <sphereGeometry args={[0.025, 16, 16]} />
      <meshBasicMaterial 
        color="#00e0ff" 
        transparent
        opacity={0.8}
        depthTest={false}
      />
      {/* 添加外层发光效果 */}
      <mesh scale={1.5} renderOrder={9999}>
        <sphereGeometry args={[0.025, 16, 16]} />
        <meshBasicMaterial 
          color="#00e0ff" 
          transparent
          opacity={0.3}
          depthTest={false}
        />
      </mesh>
    </mesh>
  )
}

export default HandCursor
