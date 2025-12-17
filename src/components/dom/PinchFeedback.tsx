'use client'

import { motion, AnimatePresence } from 'framer-motion'

interface PinchFeedbackProps {
  progress: number // 0 to 1
  position: { x: number; y: number } | null
}

const PinchFeedback = ({ progress, position }: PinchFeedbackProps) => {
  const isVisible = position !== null && progress > 0;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className='fixed top-0 left-0 pointer-events-none z-50'
          style={{
            left: position!.x,
            top: position!.y,
          }}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className='w-20 h-20 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center p-1'
            style={{
              background: `conic-gradient(from 0deg, #f59e0b ${progress * 360}deg, rgba(255,255,255,0.1) 0deg)`,
            }}
          >
            <div className='w-full h-full bg-gray-900/80 rounded-full backdrop-blur-sm' />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default PinchFeedback
