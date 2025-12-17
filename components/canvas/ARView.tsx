'use client'

import { XR, ARButton } from '@react-three/xr'
import { Canvas } from '@react-three/fiber'

export default function ARView({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
      <ARButton />
      <Canvas>
        <XR>
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 5]} intensity={1} />
          {children}
        </XR>
      </Canvas>
    </div>
  )
}

