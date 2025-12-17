'use client'

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Landmark } from '@mediapipe/tasks-vision'
import * as THREE from 'three'

interface HandCursorProps {
  landmarks: Landmark[] | null
}

const HandCursor = ({ landmarks }: HandCursorProps) => {
  const cursorRef = useRef<THREE.Mesh>(null)
  const { viewport, camera } = useThree()

  // Index finger tip is landmark 8
  const indexFingerTip = useMemo(() => 
    landmarks && landmarks.length > 8 ? landmarks[8] : null
  , [landmarks])

  const targetPosition = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    if (indexFingerTip && cursorRef.current) {
      // Convert normalized screen coordinates (0 to 1) to world coordinates
      const x = (indexFingerTip.x - 0.5) * viewport.width
      const y = -(indexFingerTip.y - 0.5) * viewport.height
      
      // Project this onto a plane a certain distance from the camera
      // We'll place it 1 unit in front of the camera for interaction
      targetPosition.set(x, y, -1).unproject(camera)

      // Smoothly move the cursor to the target position (lerp)
      cursorRef.current.position.lerp(targetPosition, 0.3)
      cursorRef.current.visible = true
    } else if (cursorRef.current) {
      cursorRef.current.visible = false
    }
  })

  return (
    <mesh ref={cursorRef} visible={false}>
      <sphereGeometry args={[0.03, 16, 16]} />
      <meshStandardMaterial 
        color="cyan" 
        emissive="cyan"
        emissiveIntensity={2}
        toneMapped={false}
      />
    </mesh>
  )
}

export default HandCursor

