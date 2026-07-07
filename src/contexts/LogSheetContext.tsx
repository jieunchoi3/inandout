import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'

interface LogSheetContextType {
  isOpen: boolean
  openLogSheet: () => void
  closeLogSheet: () => void
  editTransaction: (id: string) => void
  editingId: string | null
}

const LogSheetContext = createContext<LogSheetContextType | null>(null)

export function LogSheetProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const openLogSheet = useCallback(() => {
    setEditingId(null)
    setIsOpen(true)
  }, [])

  const closeLogSheet = useCallback(() => {
    setIsOpen(false)
    setEditingId(null)
  }, [])

  const editTransaction = useCallback((id: string) => {
    setEditingId(id)
    setIsOpen(true)
  }, [])

  return (
    <LogSheetContext.Provider value={{ isOpen, openLogSheet, closeLogSheet, editTransaction, editingId }}>
      {children}
    </LogSheetContext.Provider>
  )
}

export function useLogSheet() {
  const ctx = useContext(LogSheetContext)
  if (!ctx) throw new Error('useLogSheet must be used within LogSheetProvider')
  return ctx
}
