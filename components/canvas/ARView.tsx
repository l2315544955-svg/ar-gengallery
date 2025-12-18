'use client'

import { XR, ARButton } from '@react-three/xr'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Grid, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { useRef } from 'react'
import HandCursor from './HandCursor' // Import the new component
import { useHandTrackingStore } from '@/store/hand-tracking-store'

function ARBackgroundGrid() {
  const groupRef = useRef<THREE.Object3D>(null!)
  const { camera } = useThree()

  useFrame((_, delta) => {
    if (!groupRef.current) return
    groupRef.current.position.copy(camera.position)
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
    groupRef.current.position.addScaledVector(forward, 4)
    groupRef.current.quaternion.copy(camera.quaternion)
    groupRef.current.rotateX(Math.PI / 2)
    const grid = groupRef.current.children[0] as THREE.Object3D | undefined
    if (grid) {
      grid.position.y = (grid.position.y - delta * 0.5) % 5
    }
  })

  return (
    <group ref={groupRef}>
      <Grid
        position={[0, 0, 0]}
        args={[100, 100]}
        cellSize={0.6}
        cellThickness={1.2}
        cellColor={'#8a8a8a'}
        sectionSize={2.5}
        sectionThickness={2}
        sectionColor={'#00f0ff'}
        fadeDistance={25}
        fadeStrength={1}
        infiniteGrid
        scale={4}
      />
    </group>
  )
}

// Custom hook for air-grab rotation logic
function useAirGrabRotation(controlsRef: React.RefObject<any>) {
  const { gesture, landmarks } = useHandTrackingStore()
  const isPinching = gesture === 'PINCH'
  const lastPosition = useRef<THREE.Vector2 | null>(null)

  useFrame(() => {
    const controls = controlsRef.current
    if (!controls) return

    if (isPinching && landmarks && landmarks.length > 8) {
      controls.enableRotate = false // Disable mouse rotation
      const currentPosition = new THREE.Vector2(landmarks[8].x, landmarks[8].y)

      if (lastPosition.current) {
        const deltaX = currentPosition.x - lastPosition.current.x
        const deltaY = currentPosition.y - lastPosition.current.y

        const rotationSpeed = 4
        controls.setAzimuthalAngle(controls.getAzimuthalAngle() - deltaX * rotationSpeed)
        controls.setPolarAngle(controls.getPolarAngle() - deltaY * rotationSpeed)
      }

      lastPosition.current = currentPosition
    } else {
      if (!controls.enableRotate) {
        controls.enableRotate = true // Re-enable mouse rotation only once
      }
      lastPosition.current = null
    }
  })
}

export default function ARView({ children }: { children: React.ReactNode }) {
  const controlsRef = useRef<any>(null)
  useAirGrabRotation(controlsRef)

  // This separate useFrame ensures damping is always applied
  useFrame(() => {
    controlsRef.current?.update()
  })

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
      <ARButton />
      <Canvas>
        <XR>
          <ARBackgroundGrid />
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 5]} intensity={1} />
          
          <HandCursor />

          <OrbitControls 
            ref={controlsRef} 
            enableZoom={true} 
            enablePan={false}
            enableDamping // Enable smooth transitions
            dampingFactor={0.1} // Adjust for desired 'weight'
            minDistance={0.3}
            maxDistance={1.5}
            minPolarAngle={Math.PI / 4}
            maxPolarAngle={Math.PI / 1.5}
          />

          {children}
        </XR>
      </Canvas>
    </div>
  )
}
