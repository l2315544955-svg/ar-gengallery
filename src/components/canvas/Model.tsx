'use client'

import { useRef, useLayoutEffect, useEffect } from 'react'
import { useLoader, useFrame, useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader'
import { Suspense } from 'react'
import * as THREE from 'three'
import type { HandResult } from '@/hooks/useHandGesture'
import ModelErrorBoundary from './ModelErrorBoundary'
import { useAppStore } from '@/store/useAppStore'

interface ModelProps {
  url: string;
  leftHand: HandResult;
  rightHand: HandResult;
}

interface LoadedModelProps extends ModelProps {}

function LoadedModel({ url, leftHand, rightHand }: LoadedModelProps) {
  const gltf = useLoader(GLTFLoader, url)
  const modelRef = useRef<THREE.Group>(null!)
  const { viewport } = useThree()

  const isAnalyzing = useAppStore((state) => state.isAnalyzing)

  const baseScaleRef = useRef(1)
  const minScaleRef = useRef(0.5)
  const maxScaleRef = useRef(2)

  // 右手滑动旋转控制（张开手掌时）
  const lastPalmXRef = useRef<number | null>(null)
  const targetRotationYRef = useRef(0)
  // 右手握拳时，依据手肘角度变化控制旋转
  const lastRightElbowAngleRef = useRef<number | null>(null)
  // 自动旋转控制
  const autoRotateSpeedRef = useRef(0.3) // 自动旋转速度
  const lastInteractionTimeRef = useRef(0) // 上次交互时间
  const pointerDownRef = useRef(false) // 鼠标交互标记
  const lastPointerXRef = useRef<number | null>(null) // 上次鼠标X位置

  // Shader management
  const modifiedShadersRef = useRef<any[]>([])

  // Sweep scan state
  const prevAnalyzingRef = useRef<boolean>(false)
  const sweepRadiusRef = useRef<number>(0)
  const sweepOriginRef = useRef<THREE.Vector3>(new THREE.Vector3())
  const sweepMaxRadiusRef = useRef<number>(1)

  useEffect(() => {
    return () => {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url)
      }
    }
  }, [url])

  useLayoutEffect(() => {
    if (!gltf.scene) return

    // Center and scale model
    const box = new THREE.Box3().setFromObject(gltf.scene)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const maxSize = Math.max(size.x, size.y, size.z)
    const desiredSize = viewport.height * 0.8
    const scale = desiredSize / maxSize

    gltf.scene.scale.setScalar(scale)
    gltf.scene.position.sub(center.multiplyScalar(scale))

    baseScaleRef.current = scale
    minScaleRef.current = scale * 0.6
    maxScaleRef.current = scale * 2.0

    // Compute an approximate max radius for sweeping
    const sphere = new THREE.Sphere()
    new THREE.Box3().setFromObject(gltf.scene).getBoundingSphere(sphere)
    sweepMaxRadiusRef.current = sphere.radius || (size.length() * 0.5)

    modifiedShadersRef.current = []

    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return

      const applyToMat = (mat: any) => {
        if (!mat || typeof mat.onBeforeCompile !== 'function') return
        obj.castShadow = true
        obj.receiveShadow = true

        if ('envMapIntensity' in mat) mat.envMapIntensity = 3.5
        if ('roughness' in mat) mat.roughness = Math.min(0.3, mat.roughness ?? 0.3)
        if ('metalness' in mat) mat.metalness = Math.max(0.85, mat.metalness ?? 0.85)

        mat.onBeforeCompile = (shader: any) => {
          // uniforms
          shader.uniforms.uRevealPos = { value: new THREE.Vector3() }
          shader.uniforms.uRadius = { value: 0.0 }
          shader.uniforms.uRingWidth = { value: 0.15 }
          shader.uniforms.uIsAnalyzing = { value: 0.0 }
          shader.uniforms.uTime = { value: 0.0 }
          shader.uniforms.uEdgeColor = { value: new THREE.Color('#00ffff') }
          shader.uniforms.uScanColor = { value: new THREE.Color('#00ffff') }
          shader.uniforms.uOverlayStrength = { value: 0.6 }
          shader.uniforms.uGridScale = { value: 12.0 }
          shader.uniforms.uLineSpeed = { value: 0.5 }
          shader.uniforms.uFresnelPower = { value: 2.2 }

          // vertex varyings
          shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            `#include <common>\n\n// Scan varyings\nvarying vec3 vScanPos;\nvarying vec3 vScanNormal;\n`
          )
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>\n  vScanPos = position;\n  vScanNormal = normalize(normalMatrix * normal);\n`
          )

          // fragment uniforms/varyings
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            `#include <common>\n\nuniform vec3 uRevealPos;\nuniform float uRadius;\nuniform float uRingWidth;\nuniform float uIsAnalyzing;\nuniform float uTime;\nuniform vec3 uEdgeColor;\nuniform vec3 uScanColor;\nuniform float uOverlayStrength;\nuniform float uGridScale;\nuniform float uLineSpeed;\nuniform float uFresnelPower;\n\nvarying vec3 vScanPos;\nvarying vec3 vScanNormal;\n`
          )

          // append effect near the end (after lighting computed)
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>\n\nif (uIsAnalyzing > 0.5) {\n  float d = distance(vScanPos, uRevealPos);\n  float halfW = max(0.0001, uRingWidth * uRadius);\n  float inner = uRadius - halfW;\n  float outer = uRadius + halfW;\n  float outerEdge = 1.0 - smoothstep(outer, outer + halfW, d);\n  float innerEdge = 1.0 - smoothstep(inner, inner - halfW, d);\n  float ringBand = clamp(outerEdge * innerEdge, 0.0, 1.0);\n\n  // Fresnel for depth
  vec3 viewDirection = normalize(vViewPosition);\n  float fresnel = 1.0 - max(dot(viewDirection, normalize(vScanNormal)), 0.0);\n  fresnel = pow(fresnel, uFresnelPower);\n\n  // Dynamic scan line along local Y
  float scanLine = sin((vScanPos.y + uTime * uLineSpeed) * 30.0);\n  scanLine = smoothstep(0.85, 1.0, scanLine);\n\n  // Tech grid from local XY
  vec2 gridUv = vScanPos.xy * uGridScale;\n  float grid = step(0.96, fract(gridUv.x)) + step(0.96, fract(gridUv.y));\n  grid = clamp(grid, 0.0, 1.0);\n\n  // Inside area (subtle) and ring (strong)
  float inside = 1.0 - smoothstep(uRadius - halfW, uRadius - halfW * 0.2, d);\n  inside = clamp(inside, 0.0, 1.0);\n\n  vec3 overlay =\n    uScanColor * (ringBand * 2.2) +\n    uScanColor * (scanLine * 0.6) +\n    uScanColor * (grid * 0.35) +\n    uEdgeColor * (fresnel * 0.5) +\n    uScanColor * (inside * 0.15);\n\n  gl_FragColor.rgb += overlay * uOverlayStrength;\n}\n`
          )

          modifiedShadersRef.current.push(shader)
        }
        mat.needsUpdate = true
      }

      if (Array.isArray((obj as any).material)) {
        ;(obj as any).material.forEach(applyToMat)
      } else {
        applyToMat((obj as any).material)
      }
    })
  }, [gltf, viewport.height])

  useFrame((state, delta) => {
    if (!modelRef.current) return

    // 检测是否有手势交互
    const hasRightHandGesture = rightHand.gesture !== 'IDLE' && rightHand.gesture !== null
    const hasLeftHandGesture = leftHand.gesture !== 'IDLE' && leftHand.gesture !== null
    const hasInteraction = hasRightHandGesture || hasLeftHandGesture || pointerDownRef.current
    
    // 更新交互时间
    if (hasInteraction) {
      lastInteractionTimeRef.current = state.clock.elapsedTime
    }
    
    // 判断是否应该自动旋转（无交互超过1秒）
    const timeSinceInteraction = state.clock.elapsedTime - lastInteractionTimeRef.current
    const shouldAutoRotate = timeSinceInteraction > 1.0

    // === 右手手势控制 ===
    
    // 1. 右手张开手掌 -> 放大模型
    // 2. 右手握拳 -> 缩小模型
    const currentScale = modelRef.current.scale.x
    let nextScale = currentScale

    if (rightHand.gesture === 'OPEN') {
      // 张开手掌时放大
      nextScale = Math.min(currentScale + baseScaleRef.current * 0.8 * delta, maxScaleRef.current)
    } else if (rightHand.gesture === 'FIST') {
      // 握拳时缩小
      nextScale = Math.max(currentScale - baseScaleRef.current * 0.8 * delta, minScaleRef.current)
    } else {
      // 其他状态下缓慢回到基础大小
      nextScale = THREE.MathUtils.lerp(currentScale, baseScaleRef.current, 0.05)
    }
    
    nextScale = THREE.MathUtils.clamp(nextScale, minScaleRef.current, maxScaleRef.current)
    modelRef.current.scale.setScalar(nextScale)

    // 3. 右手左右滑动 -> 旋转模型（仅在张开手掌时）
    if (rightHand.palmCenter && rightHand.gesture === 'OPEN') {
      const currentPalmX = rightHand.palmCenter.x
      
      if (lastPalmXRef.current !== null) {
        const deltaX = currentPalmX - lastPalmXRef.current
        // 设置微小死区，避免抖动
        const deadZone = 0.002
        if (Math.abs(deltaX) > deadZone) {
          // 滑动灵敏度：向右滑动为正，向左滑动为负
          const rotationSpeed = 3.0 // 旋转速度系数
          targetRotationYRef.current += deltaX * rotationSpeed
        }
      }
      
      lastPalmXRef.current = currentPalmX
    } else {
      lastPalmXRef.current = null
    }

    // 右手握拳 -> 使用掌面滚转角（5->17向量）控制模型旋转，使“手肘往哪个方向转动模型就往哪个方向转动”
    if (rightHand.gesture === 'FIST' && rightHand.palmRollAngle != null) {
      if (lastRightElbowAngleRef.current != null) {
        let dAngle = rightHand.palmRollAngle - lastRightElbowAngleRef.current
        // 规范化到[-PI, PI]
        dAngle = Math.atan2(Math.sin(dAngle), Math.cos(dAngle))
        const rollToYawSign = 1 // 保持“手肘往哪个方向转，模型就往哪个方向转”
        const elbowRotationGain = 1.2 // 旋转增益，可按需调节
        targetRotationYRef.current += dAngle * elbowRotationGain * rollToYawSign
      }
      lastRightElbowAngleRef.current = rightHand.palmRollAngle
    } else {
      lastRightElbowAngleRef.current = null
    }

    // 自动旋转：无交互超过1秒时缓慢自转
    if (shouldAutoRotate) {
      targetRotationYRef.current += autoRotateSpeedRef.current * delta
    }

    // 平滑旋转到目标角度
    modelRef.current.rotation.y = THREE.MathUtils.lerp(
      modelRef.current.rotation.y,
      targetRotationYRef.current,
      0.15
    )

    // === 分析扫描效果 ===
    
    // Start sweep on analyze rising edge; lock origin
    const wasAnalyzing = prevAnalyzingRef.current
    if (isAnalyzing && !wasAnalyzing) {
      // Origin at fingertip if available, else model center
      const origin = new THREE.Vector3()
      if (leftHand.landmarks && leftHand.landmarks.length > 8) {
        const tip = leftHand.landmarks[8]
        origin.set(
          (tip.x - 0.5) * viewport.width,
          -(tip.y - 0.5) * viewport.height,
          0.5
        )
        modelRef.current.worldToLocal(origin)
      } else {
        origin.set(0, 0, 0)
      }
      sweepOriginRef.current.copy(origin)
      sweepRadiusRef.current = 0
    }
    prevAnalyzingRef.current = isAnalyzing

    // Advance or decay sweep radius
    const sweepSpeed = 0.9
    if (isAnalyzing) {
      sweepRadiusRef.current = Math.min(
        sweepMaxRadiusRef.current * 1.2,
        sweepRadiusRef.current + sweepSpeed * sweepMaxRadiusRef.current * delta
      )
    } else {
      sweepRadiusRef.current = THREE.MathUtils.lerp(sweepRadiusRef.current, 0, 0.15)
    }

    // Update all shader uniforms
    for (const shader of modifiedShadersRef.current) {
      shader.uniforms.uTime.value = state.clock.elapsedTime
      shader.uniforms.uIsAnalyzing.value = isAnalyzing ? 1.0 : 0.0
      shader.uniforms.uRevealPos.value.copy(sweepOriginRef.current)
      shader.uniforms.uRadius.value = sweepRadiusRef.current
      shader.uniforms.uRingWidth.value = 0.08
      shader.uniforms.uOverlayStrength.value = 0.55
      shader.uniforms.uGridScale.value = 14.0
      shader.uniforms.uLineSpeed.value = 0.6
      shader.uniforms.uFresnelPower.value = 2.4
    }
  })

  const handlePointerDown = (e: any) => {
    pointerDownRef.current = true
    lastPointerXRef.current = (e.clientX ?? e.pointer?.x ?? 0)
    // 阻止事件冒泡，避免其它交互干扰
    e.stopPropagation?.()
  }

  const handlePointerUp = (e: any) => {
    pointerDownRef.current = false
    lastPointerXRef.current = null
    e.stopPropagation?.()
  }

  const handlePointerMove = (e: any) => {
    if (!pointerDownRef.current) return
    const x = (e.clientX ?? e.pointer?.x ?? 0)
    if (lastPointerXRef.current != null) {
      const dx = x - lastPointerXRef.current
      const deadZone = 0.5 // 像素死区，避免微抖
      if (Math.abs(dx) > deadZone) {
        const pointerRotationGain = 0.008 // 每像素旋转增益（弧度）
        targetRotationYRef.current += dx * pointerRotationGain
        lastInteractionTimeRef.current = (e?.clock?.elapsedTime ?? performance.now() / 1000)
      }
    }
    lastPointerXRef.current = x
    e.stopPropagation?.()
  }

  return (
    <primitive
      ref={modelRef}
      object={gltf.scene}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerOut={handlePointerUp}
      onPointerMove={handlePointerMove}
    />
  )
}

export default function Model({ url, leftHand, rightHand }: ModelProps) {
  return (
    <Suspense fallback={<mesh><boxGeometry args={[0.2, 0.2, 0.2]} /><meshStandardMaterial color="lightblue" /></mesh>}>
      <ModelErrorBoundary>
        <LoadedModel url={url} leftHand={leftHand} rightHand={rightHand} />
      </ModelErrorBoundary>
    </Suspense>
  )
}
