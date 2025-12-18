import { create } from 'zustand'

interface AppState {
  getSnapshot: () => string | null
  setGetSnapshot: (fn: () => string | null) => void
  isAnalyzing: boolean
  setIsAnalyzing: (isAnalyzing: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  getSnapshot: () => null,
  setGetSnapshot: (fn) => set({ getSnapshot: fn }),
  isAnalyzing: false, // Initial state is not analyzing
  setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
}))
