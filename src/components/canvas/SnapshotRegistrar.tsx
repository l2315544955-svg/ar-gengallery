'use client'

import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { useAppStore } from '@/store/useAppStore'

/**
 * 这个组件在 Canvas 内部运行,将截图功能注册到全局状态
 */
export default function SnapshotRegistrar() {
  const setGetSnapshot = useAppStore((state) => state.setGetSnapshot)
  const { gl, scene, camera } = useThree()

  useEffect(() => {
    setGetSnapshot(() => {
      // 强制渲染一帧
      gl.render(scene, camera)
      // 返回 base64 编码的 JPEG 图像
      return gl.domElement.toDataURL('image/jpeg', 0.8)
    })
  }, [gl, scene, camera, setGetSnapshot])

  // 此组件不渲染任何可见内容
  return null
}

