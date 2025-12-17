'use client'

import { XR, ARButton } from '@react-three/xr'
import { Canvas } from '@react-three/fiber'
import { Environment, ContactShadows } from '@react-three/drei'

export default function ARView({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
      <div style={{ display: 'none' }}><ARButton /></div>
      <Canvas gl={{ preserveDrawingBuffer: true }} shadows camera={{ position: [0, 1, 5], fov: 50 }}>
        <XR>
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 5]} intensity={1.5} castShadow />
          
          {/* Environment for realistic reflections */}
          <Environment preset="city" background={false} blur={0.8} />

          {children}


        </XR>
      </Canvas>
    </div>
  )
}
