import { useState, useEffect, useMemo } from 'react'
import { Search, Pencil, ChevronDown, ChevronUp } from 'lucide-react'
import { Layout } from '../components/Layout'
import { CardSkeleton } from '../components/LoadingSkeleton'
import { useTransactions } from '../hooks/useTransactions'
import { useLogSheet } from '../contexts/LogSheetContext'
import { useToast } from '../contexts/ToastContext'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { OUT_CATEGORIES, IN_CATEGORIES, getCategoryEmoji } from '../lib/constants'
import { formatCurrency, formatShortDate } from '../lib/formatters'
import { getGeminiInsight, buildHistoryInsight } from '../lib/gemini'
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import type { HistoryPeriod } from '../types'

const ALL_CATEGORIES = [...OUT_CATEGORIES, ...IN_CATEGORIES].map(c => c.name)
const PERIODS: { key: HistoryPeriod; label: string }[] = [
  { key: 'all', label: 'All time' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
]

export function History() {
  const { transactions, loading, deleteTransaction } = useTransactions()
  const { editTransaction } = useLogSheet()
  const { showToast } = useToast()
  const { user } = useAuth()

  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState<HistoryPeriod>('all')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [insight, setInsight] = useState('')
  const [noSpendDays, setNoSpendDays] = useState<string[]>([])

  useEffect(() => {
    if (!user) return
    supabase.from('no_spend_days').select('date').eq('user_id', user.id).then(({ data }) => {
      if (data) setNoSpendDays(data.map(d => d.date))
    })
  }, [user])

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]

  const filtered = useMemo(() => {
    let result = [...transactions]

    if (period !== 'all') {
      const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
      const cutoff = new Date(now.getTime() - days * 86400000).toISOString().split('T')[0]
      result = result.filter(t => t.date >= cutoff)
    }

    if (categoryFilter !== 'All') {
      result = result.filter(t => t.category === categoryFilter)
    }

    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(t =>
        t.where_name.toLowerCase().includes(q) ||
        (t.item_name?.toLowerCase().includes(q)) ||
        (t.category?.toLowerCase().includes(q))
      )
    }

    return result
  }, [transactions, period, categoryFilter, search])

  const monthTx = transactions.filter(t => t.date >= monthStart && t.date <= monthEnd)
  const monthSpent = monthTx.filter(t => t.type === 'out').reduce((s, t) => s + Number(t.amount), 0)
  const monthReceived = monthTx.filter(t => t.type === 'in').reduce((s, t) => s + Number(t.amount), 0)

  useEffect(() => {
    if (monthTx.length > 0) {
      const prompt = buildHistoryInsight(monthSpent, monthReceived, now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))
      getGeminiInsight(prompt, '').then(setInsight)
    }
  }, [monthSpent, monthReceived])

  const calendarData = useMemo(() => {
    const year = now.getFullYear()
    const month = now.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const dailySpend: Record<string, number> = {}

    transactions.filter(t => t.type === 'out').forEach(t => {
      const d = t.date
      if (d.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)) {
        dailySpend[d] = (dailySpend[d] || 0) + Number(t.amount)
      }
    })

    const maxSpend = Math.max(...Object.values(dailySpend), 1)
    const cells: { day: number; date: string; spend: number; intensity: number }[] = []

    for (let i = 0; i < firstDay; i++) cells.push({ day: 0, date: '', spend: 0, intensity: 0 })
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const spend = dailySpend[date] || 0
      cells.push({ day: d, date, spend, intensity: spend / maxSpend })
    }

    return cells
  }, [transactions])

  const dayTransactions = selectedDay
    ? transactions.filter(t => t.date === selectedDay)
    : []

  const handleMarkNoSpend = async (date: string) => {
    if (!user) return
    await supabase.from('no_spend_days').upsert({ user_id: user.id, date }, { onConflict: 'user_id,date' })
    setNoSpendDays(prev => [...prev, date])
    showToast('Marked as £0 day')
    setSelectedDay(null)
  }

  const handleDelete = async (id: string) => {
    await deleteTransaction(id)
    showToast('Transaction deleted')
  }

  const grouped = useMemo(() => {
    const groups: Record<string, typeof filtered> = {}
    filtered.forEach(t => {
      if (!groups[t.date]) groups[t.date] = []
      groups[t.date].push(t)
    })
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]))
  }, [filtered])

  const monthTotal = filtered.reduce((s, t) => t.type === 'out' ? s + Number(t.amount) : s, 0)

  if (loading) {
    return (
      <Layout showSettings={false}>
        <h1 className="text-2xl font-bold mb-6">History</h1>
        <CardSkeleton />
      </Layout>
    )
  }

  return (
    <Layout showSettings={false}>
      <h1 className="text-2xl font-bold mb-4">History</h1>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search transactions..."
          autoFocus
          className="w-full pl-10 pr-4 py-3 bg-card rounded-2xl text-sm outline-none focus:ring-2 focus:ring-accent/30 shadow-sm"
        />
      </div>

      {!search && (
        <>
          {/* Period tabs */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
            {PERIODS.map(p => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  period === p.key ? 'bg-text text-white' : 'bg-card text-text-secondary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Category chips */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
            <button
              onClick={() => setCategoryFilter('All')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                categoryFilter === 'All' ? 'bg-accent text-white' : 'bg-card text-text-secondary'
              }`}
            >
              All
            </button>
            {ALL_CATEGORIES.map(c => (
              <button
                key={c}
                onClick={() => setCategoryFilter(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                  categoryFilter === c ? 'bg-accent text-white' : 'bg-card text-text-secondary'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Calendar heatmap */}
          <div className="bg-card rounded-2xl p-4 shadow-sm mb-4">
            <p className="text-sm font-medium text-text-secondary mb-3">
              {now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <div key={i} className="text-center text-[10px] text-text-secondary font-medium">{d}</div>
              ))}
              {calendarData.map((cell, i) => {
                if (cell.day === 0) return <div key={`empty-${i}`} />
                const isNoSpend = noSpendDays.includes(cell.date)

                let bg = 'bg-transparent border border-dashed border-gray-300'
                if (isNoSpend || (cell.spend === 0 && transactions.some(t => t.date === cell.date && t.type === 'in'))) {
                  bg = 'bg-cream'
                } else if (cell.spend > 0) {
                  if (cell.intensity < 0.33) bg = 'bg-beige-light'
                  else if (cell.intensity < 0.66) bg = 'bg-beige-medium'
                  else bg = 'bg-beige-dark'
                }

                return (
                  <button
                    key={cell.date}
                    onClick={() => setSelectedDay(cell.date)}
                    className={`aspect-square rounded-lg text-[10px] font-medium flex items-center justify-center transition-colors ${bg} ${
                      selectedDay === cell.date ? 'ring-2 ring-accent' : ''
                    }`}
                  >
                    {isNoSpend ? '✓' : cell.day}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}

      {/* This Month Summary */}
      {!search && (
        <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
          <h3 className="text-sm font-medium text-text-secondary mb-3">This Month</h3>
          <div className="flex items-center gap-4">
            <div className="w-20 h-20">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Spent', value: monthSpent },
                      { name: 'Kept', value: Math.max(monthReceived - monthSpent, 0) },
                    ]}
                    cx="50%" cy="50%" innerRadius={22} outerRadius={36} dataKey="value" stroke="none"
                  >
                    <Cell fill="#8b6914" />
                    <Cell fill="#e8ddd0" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-text-secondary">Spent</span>
                <span className="font-semibold">{formatCurrency(monthSpent)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-text-secondary">Received</span>
                <span className="font-semibold text-green-600">{formatCurrency(monthReceived)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-text-secondary">Net</span>
                <span className="font-semibold">{formatCurrency(monthReceived - monthSpent)}</span>
              </div>
            </div>
          </div>
          {insight && (
            <p className="text-xs text-text-secondary mt-3 italic border-t border-border pt-3">{insight}</p>
          )}
        </div>
      )}

      {/* Transactions list */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden mb-4">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between p-5"
        >
          <div>
            <h3 className="text-sm font-medium text-text-secondary">Transactions</h3>
            <p className="text-lg font-bold mt-0.5">{formatCurrency(monthTotal)}</p>
          </div>
          {expanded ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-secondary" />}
        </button>

        {expanded && (
          <div className="px-5 pb-5">
            {grouped.length === 0 ? (
              <p className="text-sm text-text-secondary text-center py-4">No transactions found</p>
            ) : (
              grouped.map(([date, txs]) => (
                <div key={date} className="mb-4 last:mb-0">
                  <p className="text-xs font-medium text-text-secondary mb-2">{formatShortDate(date)}</p>
                  {txs.map(tx => (
                    <div key={tx.id} className="flex items-center justify-between py-2.5 border-b border-border/50 last:border-0">
                      <div className="flex items-center gap-3">
                        <span>{getCategoryEmoji(tx.category)}</span>
                        <div>
                          <p className="text-sm font-medium">{tx.where_name}</p>
                          <p className="text-xs text-text-secondary">{tx.category || tx.type}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-semibold ${tx.type === 'in' ? 'text-green-600' : ''}`}>
                          {tx.type === 'in' ? '+' : '-'}{formatCurrency(Number(tx.amount))}
                        </span>
                        <button onClick={() => editTransaction(tx.id)} className="p-1 text-text-secondary hover:text-accent">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Search results */}
      {search && (
        <div className="bg-card rounded-2xl p-5 shadow-sm">
          {filtered.length === 0 ? (
            <p className="text-sm text-text-secondary text-center py-4">No results for "{search}"</p>
          ) : (
            filtered.map(tx => (
              <div key={tx.id} className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
                <div>
                  <p className="text-sm font-medium">{tx.where_name}</p>
                  <p className="text-xs text-text-secondary">{tx.category} · {formatShortDate(tx.date)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{formatCurrency(Number(tx.amount))}</span>
                  <button onClick={() => editTransaction(tx.id)} className="p-1 text-text-secondary">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Day detail sheet */}
      {selectedDay && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="sheet-backdrop absolute inset-0" onClick={() => setSelectedDay(null)} />
          <div className="relative w-full max-w-lg bg-card rounded-t-3xl animate-slide-up p-6 max-h-[70vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">{formatShortDate(selectedDay)}</h3>
            {dayTransactions.length === 0 ? (
              <p className="text-sm text-text-secondary mb-4">No transactions this day</p>
            ) : (
              dayTransactions.map(tx => (
                <div key={tx.id} className="flex items-center justify-between py-3 border-b border-border/50">
                  <div>
                    <p className="text-sm font-medium">{tx.where_name}</p>
                    <p className="text-xs text-text-secondary">{tx.category || tx.type}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{formatCurrency(Number(tx.amount))}</span>
                    <button onClick={() => editTransaction(tx.id)} className="text-xs text-accent">Edit</button>
                    <button onClick={() => handleDelete(tx.id)} className="text-xs text-red-500">Delete</button>
                  </div>
                </div>
              ))
            )}
            <button
              onClick={() => handleMarkNoSpend(selectedDay)}
              className="w-full mt-4 py-3 bg-surface rounded-xl text-sm font-medium"
            >
              Mark as £0 day
            </button>
          </div>
        </div>
      )}
    </Layout>
  )
}
