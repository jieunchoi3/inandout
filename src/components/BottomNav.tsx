import { NavLink, useLocation } from 'react-router-dom'
import { Home, BarChart3, Plus, Clock, MessageCircle } from 'lucide-react'
import { useLogSheet } from '../contexts/LogSheetContext'

export function BottomNav() {
  const location = useLocation()
  const { openLogSheet } = useLogSheet()

  const tabs = [
    { to: '/home', icon: Home, label: 'Home' },
    { to: '/analysis', icon: BarChart3, label: 'Analysis' },
    { to: 'log', icon: Plus, label: 'Log' },
    { to: '/history', icon: Clock, label: 'History' },
    { to: '/adviser', icon: MessageCircle, label: 'Adviser' },
  ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card/80 backdrop-blur-xl border-t border-border z-40">
      <div className="max-w-lg mx-auto flex items-center justify-around px-2 pb-safe pt-2">
        {tabs.map(tab => {
          if (tab.to === 'log') {
            return (
              <button
                key="log"
                onClick={openLogSheet}
                className="flex flex-col items-center gap-0.5 -mt-4"
              >
                <div className="w-14 h-14 bg-accent rounded-full flex items-center justify-center shadow-lg shadow-accent/30">
                  <Plus className="w-7 h-7 text-white" strokeWidth={2.5} />
                </div>
              </button>
            )
          }

          const isActive = location.pathname === tab.to
          const Icon = tab.icon

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={`flex flex-col items-center gap-0.5 py-2 px-3 rounded-xl transition-colors ${
                isActive ? 'text-accent' : 'text-text-secondary'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[10px] font-medium">{tab.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
