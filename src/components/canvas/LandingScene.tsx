'use client'

import React, { useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Mesh } from 'three' // Type for the ref
import { EffectComposer, Bloom, Noise, Glitch } from '@react-three/postprocessing'
import { Sphere, MeshDistortMaterial } from '@react-three/drei' // Import new components

const LandingScene = () => {
  const meshRef = useRef<Mesh>(null!)

  useFrame(({ clock, mouse }) => {
    if (meshRef.current) {
      // Parallax tilt effect
      const targetX = mouse.y * 0.2 // Increased sensitivity for a more noticeable effect
      const targetY = mouse.x * 0.2

      // Smoothly interpolate to the target rotation
      meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, targetX, 0.02)
      // The MeshDistortMaterial handles its own animation, so we just apply the mouse-driven rotation.
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, targetY, 0.02)
    }
  })

  return (
    <>
      <Sphere ref={meshRef} args={[1.5, 64, 64]}>
        <MeshDistortMaterial
          color='#00f0ff' // Cyan color for the wireframe
          distort={0.55} // Amount of distortion
          speed={2.5} // Animation speed
          wireframe={true}
        />
      </Sphere>

      <EffectComposer>
        <Bloom luminanceThreshold={0} luminanceSmoothing={0.9} height={300} intensity={2} />
        <Noise opacity={0.02} />
        <Glitch
          delay={new THREE.Vector2(1.5, 3.5)}
          duration={new THREE.Vector2(0.6, 1.0)}
          strength={new THREE.Vector2(0.3, 1.0)}
          active // Start enabled
          ratio={0.85} // Likelihood of glitching
        />
      </EffectComposer>
    </>
  )
}

export default LandingScene
