'use client'

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Trail } from '@react-three/drei'
import * as THREE from 'three'
import { useHandTrackingStore } from '@/store/hand-tracking-store' // Assuming this store exists

const HandCursor = () => {
  const { landmarks, gesture } = useHandTrackingStore()
  const { viewport } = useThree()
  const cursorRef = useRef<THREE.Mesh>(null!)

  const isPinching = useMemo(() => gesture === 'PINCH', [gesture])

  const targetPosition = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    if (landmarks && landmarks.length > 8) {
      const indexFingerTip = landmarks[8]
      // Map normalized 2D coordinates to the 3D viewport
      const x = (indexFingerTip.x - 0.5) * viewport.width
      const y = -(indexFingerTip.y - 0.5) * viewport.height
      const z = 0 // Keep Z fixed for now

      targetPosition.set(x, y, z)

      // Smoothly move the cursor to the target position (lerp)
      if (cursorRef.current) {
        cursorRef.current.position.lerp(targetPosition, 0.2)
      }
    } else {
      // If no landmarks, hide the cursor far away
      targetPosition.set(0, 0, 10000)
      if (cursorRef.current) {
        cursorRef.current.position.copy(targetPosition)
      }
    }
  })

  const trailColor = isPinching ? '#FFD700' : '#00FFFF' // Gold for pinch, Cyan otherwise

  return (
    <Trail
      width={1.5}
      length={8}
      color={new THREE.Color(trailColor)}
      attenuation={(t) => t * t}
    >
      <mesh ref={cursorRef}>
        <torusGeometry args={[0.1, 0.02, 16, 100]} />
        <meshStandardMaterial
          color={trailColor}
          emissive={trailColor}
          emissiveIntensity={2}
          toneMapped={false}
          transparent
          opacity={0.8}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </Trail>
  )
}

export default HandCursor

