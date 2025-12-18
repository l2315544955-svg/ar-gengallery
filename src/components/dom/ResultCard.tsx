'use client'

import { motion } from 'framer-motion'

interface ResultCardProps {
  title: string
  content: string
  onClose: () => void
}

const ResultCard = ({ title, content, onClose }: ResultCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      drag
      dragMomentum={false}
      dragElastic={0.12}
      className='fixed top-6 right-6 w-[min(90vw,680px)] p-5 backdrop-blur-xl bg-black/40 border border-white/20 rounded-2xl shadow-2xl text-white z-50 cursor-grab active:cursor-grabbing'
      style={{ touchAction: 'none' }}
    >
      <div className='flex justify-between items-center mb-3 gap-3'>
        <h2 className='text-lg font-bold text-amber-300 select-none'>
          {title}
        </h2>
        <button
          onClick={onClose}
          className='w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors'
          aria-label='Close analysis card'
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className='max-h-72 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent'>
        <p className='text-base whitespace-pre-wrap leading-relaxed text-white/85'>{content}</p>
      </div>
    </motion.div>
  )
}

export default ResultCard
