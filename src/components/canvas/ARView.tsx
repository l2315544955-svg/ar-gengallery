'use client'

import { XR, ARButton } from '@react-three/xr'
import { Canvas } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import SnapshotRegistrar from './SnapshotRegistrar'
import * as THREE from 'three'

export default function ARView({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
      <div style={{ display: 'none' }}><ARButton /></div>
      <Canvas
        gl={{ preserveDrawingBuffer: true }}
        shadows
        camera={{ position: [0, 1, 5], fov: 50 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 0.3
        }}
      >
        <XR>
          <SnapshotRegistrar />

          {/* --- Studio Lighting Setup (reduced further) --- */}

          {/* Key Light */}
          <spotLight
            position={[5, 5, 5]}
            angle={0.55}
            penumbra={0.9}
            intensity={0.55}
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
          />

          {/* Fill Light */}
          <hemisphereLight groundColor="#444" intensity={0.15} />

          {/* Rim Light */}
          <directionalLight position={[-2, -5, -5]} intensity={0.175} color="#9be7ff" />

          {/* Environment reflections */}
          <Environment preset="studio" background={false} blur={0.95} intensity={0.35} />

          {children}
        </XR>
      </Canvas>
    </div>
  )
}
