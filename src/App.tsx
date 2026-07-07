import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { LogSheetProvider } from './contexts/LogSheetContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Home } from './pages/Home'
import { History } from './pages/History'
import { Analysis } from './pages/Analysis'
import { Adviser } from './pages/Adviser'
import { Settings } from './pages/Settings'
import { Sort } from './pages/Sort'

function AppShell({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return <>{children}</>
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/home" element={<AppShell><Home /></AppShell>} />
      <Route path="/history" element={<AppShell><History /></AppShell>} />
      <Route path="/analysis" element={<AppShell><Analysis /></AppShell>} />
      <Route path="/adviser" element={<AppShell><Adviser /></AppShell>} />
      <Route path="/settings" element={<AppShell><Settings /></AppShell>} />
      <Route path="/sort" element={<AppShell><Sort /></AppShell>} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <LogSheetProvider>
              <AppRoutes />
            </LogSheetProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
