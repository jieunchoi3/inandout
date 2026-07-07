import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useTransactions } from '../hooks/useTransactions'
import { useToast } from '../contexts/ToastContext'
import { OUT_CATEGORIES } from '../lib/constants'
import { formatCurrency, formatShortDate } from '../lib/formatters'

export function Sort() {
  const { transactions, updateTransaction } = useTransactions()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [skipped, setSkipped] = useState<Set<string>>(new Set())

  const unsorted = useMemo(() =>
    transactions.filter(t => !t.is_sorted && t.type === 'out' && !skipped.has(t.id)),
    [transactions, skipped]
  )

  const current = unsorted[0]
  const remaining = unsorted.length

  const handleCategory = async (category: string) => {
    if (!current) return
    try {
      await updateTransaction(current.id, { category, is_sorted: true })
      showToast(`Sorted as ${category}`)
    } catch {
      showToast('Failed to sort', 'error')
    }
  }

  const handleSkip = () => {
    if (!current) return
    setSkipped(prev => new Set([...prev, current.id]))
  }

  if (!current) {
    return (
      <Layout showSettings={false}>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <p className="text-5xl mb-4">✓</p>
          <h2 className="text-xl font-bold mb-2">All sorted!</h2>
          <p className="text-sm text-text-secondary mb-6">Every transaction has a category</p>
          <button
            onClick={() => navigate('/home')}
            className="px-6 py-3 bg-accent text-white rounded-full text-sm font-medium"
          >
            Back to Home
          </button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout showSettings={false}>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Sort It</h1>
        <span className="text-sm text-text-secondary font-medium">{remaining} remaining</span>
      </div>

      {/* Flashcard */}
      <div className="bg-card rounded-3xl p-8 shadow-lg text-center mb-8 animate-fade-in">
        <p className="text-3xl font-bold mb-2">{formatCurrency(Number(current.amount))}</p>
        <p className="text-lg font-medium mb-1">{current.where_name}</p>
        {current.item_name && (
          <p className="text-sm text-text-secondary mb-1">{current.item_name}</p>
        )}
        <p className="text-xs text-text-secondary">{formatShortDate(current.date)}</p>
      </div>

      <p className="text-sm text-text-secondary text-center mb-4">Tap a category</p>

      <div className="flex flex-wrap gap-2 justify-center mb-8">
        {OUT_CATEGORIES.map(c => (
          <button
            key={c.name}
            onClick={() => handleCategory(c.name)}
            className="px-4 py-2.5 bg-card rounded-full text-sm font-medium shadow-sm hover:bg-accent hover:text-white transition-colors active:scale-95"
          >
            {c.emoji} {c.name}
          </button>
        ))}
      </div>

      <button
        onClick={handleSkip}
        className="w-full py-3 text-sm text-text-secondary font-medium"
      >
        Skip for now
      </button>
    </Layout>
  )
}
