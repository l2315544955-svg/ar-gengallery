'use client'

import { useEffect, useRef } from 'react'
import { Landmark } from '@mediapipe/tasks-vision'
import { Gesture } from '@/hooks/useHandGesture'

interface GlobalGestureClickProps {
  landmarks: Landmark[] | null
  gesture: Gesture
}

/**
 * 全局手势点击组件
 * 监听食指与大拇指的捏合手势：
 * - 短按（< 500ms）：触发点击
 * - 长按（>= 3000ms）：触发分析（由 page.tsx 处理）
 */
const GlobalGestureClick = ({ landmarks, gesture }: GlobalGestureClickProps) => {
  const lastGestureRef = useRef<Gesture>('IDLE')
  const pinchStartTimeRef = useRef<number>(0)
  const pinchPositionRef = useRef<{ x: number; y: number } | null>(null)
  const clickCooldownRef = useRef<number>(0)

  useEffect(() => {
    const now = Date.now()
    
    // 检测捏合开始
    if (gesture === 'PINCH' && lastGestureRef.current !== 'PINCH') {
      pinchStartTimeRef.current = now
      
      // 记录捏合位置（食指指尖）
      if (landmarks && landmarks.length > 8) {
        const indexTip = landmarks[8]
        pinchPositionRef.current = {
          x: indexTip.x * window.innerWidth,
          y: indexTip.y * window.innerHeight
        }
      }
    }
    
    // 检测捏合释放
    if (gesture !== 'PINCH' && lastGestureRef.current === 'PINCH') {
      const pinchDuration = now - pinchStartTimeRef.current
      
      // 短按判定：捏合时长 < 500ms 且不在冷却期
      if (
        pinchDuration < 500 && 
        pinchPositionRef.current &&
        now - clickCooldownRef.current > 300
      ) {
        const { x, y } = pinchPositionRef.current
        
        // 获取该位置的元素
        const element = document.elementFromPoint(x, y)
        
        if (element) {
          console.log('Short pinch click detected at:', { x, y }, 'Duration:', pinchDuration, 'Element:', element)
          
          // 创建并派发点击事件
          const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
          })
          
          element.dispatchEvent(clickEvent)
          
          // 如果是可点击元素，也尝试触发其原生点击
          if (
            element instanceof HTMLButtonElement ||
            element instanceof HTMLAnchorElement ||
            element.getAttribute('role') === 'button'
          ) {
            (element as HTMLElement).click()
          }
          
          // 设置冷却时间
          clickCooldownRef.current = now
          
          // 添加视觉反馈
          createClickFeedback(x, y)
        }
      }
      
      // 重置状态
      pinchStartTimeRef.current = 0
      pinchPositionRef.current = null
    }
    
    lastGestureRef.current = gesture
  }, [gesture, landmarks])

  return null
}

/**
 * 创建点击位置的视觉反馈动画
 */
function createClickFeedback(x: number, y: number) {
  const feedback = document.createElement('div')
  feedback.style.position = 'fixed'
  feedback.style.left = `${x}px`
  feedback.style.top = `${y}px`
  feedback.style.width = '20px'
  feedback.style.height = '20px'
  feedback.style.borderRadius = '50%'
  feedback.style.border = '2px solid #00e0ff'
  feedback.style.transform = 'translate(-50%, -50%)'
  feedback.style.pointerEvents = 'none'
  feedback.style.zIndex = '99999'
  feedback.style.animation = 'clickPulse 0.4s ease-out'
  
  // 添加CSS动画
  if (!document.getElementById('click-feedback-style')) {
    const style = document.createElement('style')
    style.id = 'click-feedback-style'
    style.textContent = `
      @keyframes clickPulse {
        0% {
          transform: translate(-50%, -50%) scale(0.5);
          opacity: 1;
        }
        100% {
          transform: translate(-50%, -50%) scale(2);
          opacity: 0;
        }
      }
    `
    document.head.appendChild(style)
  }
  
  document.body.appendChild(feedback)
  
  setTimeout(() => {
    document.body.removeChild(feedback)
  }, 400)
}

export default GlobalGestureClick

