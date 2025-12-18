'use client'

import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, extend } from '@react-three/fiber'
import { shaderMaterial } from '@react-three/drei'
import { Points } from 'three' // Type for the ref

// Define the shader material using drei's helper
const CyberpunkSphereMaterial = shaderMaterial(
  // Uniforms
  {
    uTime: 0,
    uMouse: new THREE.Vector3(0, 0, 0),
    uColor1: new THREE.Color('#00f0ff'), // Cyan
    uColor2: new THREE.Color('#bd00ff'), // Purple
  },
  // Vertex Shader
  /*glsl*/ `
    uniform float uTime;
    uniform vec3 uMouse;
    attribute float aRandom;
    varying float vY;

    void main() {
      vec4 modelPosition = modelMatrix * vec4(position, 1.0);

      // Breathing effect
      float breath = sin(uTime * 0.5 + aRandom * 10.0) * 0.1;
      modelPosition.xyz += normalize(modelPosition.xyz) * breath;

      // Splitting/repulsion effect
      float dist = distance(modelPosition.xyz, uMouse);
      if (dist < 0.5) {
        vec3 dir = normalize(modelPosition.xyz - uMouse);
        modelPosition.xyz += dir * (0.5 - dist) * 2.0;
      }

      vec4 viewPosition = viewMatrix * modelPosition;
      vec4 projectedPosition = projectionMatrix * viewPosition;

      gl_Position = projectedPosition;

      // Size based on depth
      gl_PointSize = 30.0 * (1.0 / -viewPosition.z);

      vY = position.y;
    }
  `,
  // Fragment Shader
  /*glsl*/ `
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    varying float vY;

    void main() {
      // Create a soft circular glow
      float dist = distance(gl_PointCoord, vec2(0.5));
      if (dist > 0.5) {
        discard;
      }
      float strength = 1.0 - dist * 2.0;

      // Mix colors based on y-coordinate
      vec3 color = mix(uColor1, uColor2, smoothstep(-1.8, 1.8, vY));

      gl_FragColor = vec4(color, strength * 0.8);
    }
  `,
)

extend({ CyberpunkSphereMaterial })

const CyberpunkSphere = () => {
  const pointsRef = useRef<Points>(null!)
  const materialRef = useRef<any>(null!)

  const particleCount = 4000
  const radius = 1.8

  const [positions, randoms] = useMemo(() => {
    const positions = new Float32Array(particleCount * 3)
    const randoms = new Float32Array(particleCount)

    for (let i = 0; i < particleCount; i++) {
      const x = (Math.random() - 0.5) * 2
      const y = (Math.random() - 0.5) * 2
      const z = (Math.random() - 0.5) * 2

      const vec = new THREE.Vector3(x, y, z).normalize().multiplyScalar(radius)
      vec.toArray(positions, i * 3)

      randoms[i] = Math.random()
    }

    return [positions, randoms]
  }, [particleCount, radius])

  useFrame(({ clock, pointer }) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += 0.0005
    }
    if (materialRef.current) {
      materialRef.current.uTime = clock.elapsedTime

      // Update mouse position - converting from NDC to world space
      const vec = new THREE.Vector3(pointer.x, pointer.y, 0.5)
      vec.unproject(clock.camera)
      const dir = vec.sub(clock.camera.position).normalize()
      const distance = -clock.camera.position.z / dir.z
      const pos = clock.camera.position.clone().add(dir.multiplyScalar(distance))
      materialRef.current.uMouse.copy(pos)
    }
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aRandom"
          count={particleCount}
          array={randoms}
          itemSize={1}
        />
      </bufferGeometry>
      {/* @ts-ignore */}
      <cyberpunkSphereMaterial ref={materialRef} transparent={true} depthWrite={false} />
    </points>
  )
}

export default CyberpunkSphere
