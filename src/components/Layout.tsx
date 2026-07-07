import { type ReactNode } from 'react'
import { BottomNav } from './BottomNav'
import { LogTransactionSheet } from './LogTransactionSheet'
import { Settings } from 'lucide-react'
import { Link } from 'react-router-dom'

interface LayoutProps {
  children: ReactNode
  showSettings?: boolean
}

export function Layout({ children, showSettings = true }: LayoutProps) {
  return (
    <div className="min-h-screen bg-surface pb-24">
      {showSettings && (
        <Link
          to="/settings"
          className="fixed top-4 right-4 z-30 w-9 h-9 flex items-center justify-center rounded-full bg-card shadow-sm text-text-secondary hover:text-text transition-colors"
        >
          <Settings className="w-4 h-4" />
        </Link>
      )}
      <main className="max-w-lg mx-auto px-4 pt-6 animate-fade-in">
        {children}
      </main>
      <BottomNav />
      <LogTransactionSheet />
    </div>
  )
}
