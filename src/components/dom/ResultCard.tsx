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
      initial={{ y: '100%', opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      // Updated styles to match the new design language
      className='fixed bottom-5 left-1/2 -translate-x-1/2 w-11/12 max-w-2xl p-6 backdrop-blur-xl bg-black/30 border border-white/20 rounded-2xl shadow-2xl text-white z-50'
    >
      <div className='flex justify-between items-center mb-4'>
        <h2 className='text-xl font-bold text-amber-400'>{title}</h2>
        <button 
          onClick={onClose} 
          className='w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-colors'
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      {/* Added custom scrollbar and adjusted text opacity */}
      <div className='max-h-48 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent'>
        <p className='text-base whitespace-pre-wrap text-white/80'>{content}</p>
      </div>
    </motion.div>
  )
}

export default ResultCard
