import { useState, useEffect, useMemo } from 'react'
import { Layout } from '../components/Layout'
import { CardSkeleton } from '../components/LoadingSkeleton'
import { useTransactions } from '../hooks/useTransactions'
import { useProfile, useBudgets } from '../hooks/useProfile'
import { getPeriodDates } from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'
import { NECESSITY_LABELS } from '../lib/constants'
import { getGeminiInsight, buildAnalysisInsight } from '../lib/gemini'
import type { Period } from '../types'

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Last week' },
  { key: 'month', label: 'Last month' },
  { key: '3months', label: 'Last 3 months' },
  { key: 'year', label: 'Last year' },
]

const CATEGORY_COLORS: Record<string, string> = {
  'Cafe': '#8b6914', 'Groceries': '#34c759', 'Eating out': '#ff9500',
  'Shopping': '#af52de', 'Transport': '#0071e3', 'Subscription': '#ff2d55',
  'Travel': '#5ac8fa', 'Health': '#ff6482', 'Beauty': '#ffcc00',
  'Entertainment': '#5856d6', 'Education': '#30b0c7', 'Impulse': '#ff3b30',
}

export function Analysis() {
  const { transactions, loading } = useTransactions()
  const { profile } = useProfile()
  const { budgets } = useBudgets()
  const [period, setPeriod] = useState<Period>('month')
  const [insight, setInsight] = useState('')

  const { start, end, prevStart, prevEnd } = getPeriodDates(period)

  const periodTx = useMemo(() =>
    transactions.filter(t => t.date >= start && t.date <= end),
    [transactions, start, end]
  )

  const prevPeriodTx = useMemo(() =>
    transactions.filter(t => t.date >= prevStart && t.date <= prevEnd),
    [transactions, prevStart, prevEnd]
  )

  const totalSpend = periodTx.filter(t => t.type === 'out').reduce((s, t) => s + Number(t.amount), 0)
  const prevSpend = prevPeriodTx.filter(t => t.type === 'out').reduce((s, t) => s + Number(t.amount), 0)
  const pctChange = prevSpend > 0 ? ((totalSpend - prevSpend) / prevSpend) * 100 : 0

  const categoryBreakdown = useMemo(() => {
    const cats: Record<string, number> = {}
    periodTx.filter(t => t.type === 'out').forEach(t => {
      if (t.category) cats[t.category] = (cats[t.category] || 0) + Number(t.amount)
    })
    return Object.entries(cats).sort((a, b) => b[1] - a[1])
  }, [periodTx])

  const maxCategory = categoryBreakdown[0]?.[1] || 1

  const necessityBreakdown = useMemo(() => {
    const n: Record<string, number> = {}
    periodTx.filter(t => t.type === 'out' && t.necessity).forEach(t => {
      n[t.necessity!] = (n[t.necessity!] || 0) + Number(t.amount)
    })
    return Object.entries(n)
  }, [periodTx])

  const monthlyIncome = Number(profile?.monthly_income || 0)
  const savePct = Number(profile?.save_pct || 20)
  const investPct = Number(profile?.invest_pct || 10)
  const spendPct = Number(profile?.spend_pct || 70)

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
  const monthEnd = now.toISOString().split('T')[0]
  const monthIncome = transactions.filter(t => t.type === 'in' && t.date >= monthStart && t.date <= monthEnd)
    .reduce((s, t) => s + Number(t.amount), 0)
  const monthSpent = transactions.filter(t => t.type === 'out' && t.date >= monthStart && t.date <= monthEnd)
    .reduce((s, t) => s + Number(t.amount), 0)

  const subscriptions = transactions.filter(t =>
    t.category === 'Subscription' && t.type === 'out' && t.date >= monthStart && t.date <= monthEnd
  )
  const subTotal = subscriptions.reduce((s, t) => s + Number(t.amount), 0)

  useEffect(() => {
    if (periodTx.length > 0) {
      const label = PERIODS.find(p => p.key === period)?.label || ''
      const prompt = buildAnalysisInsight(periodTx, label)
      getGeminiInsight(prompt, '').then(setInsight)
    }
  }, [periodTx, period])

  if (loading) {
    return (
      <Layout showSettings={false}>
        <h1 className="text-2xl font-bold mb-6">Analysis</h1>
        <CardSkeleton />
      </Layout>
    )
  }

  return (
    <Layout showSettings={false}>
      <h1 className="text-2xl font-bold mb-4">Analysis</h1>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {PERIODS.map(p => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap ${
              period === p.key ? 'bg-text text-white' : 'bg-card text-text-secondary'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Total spend */}
      <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
        <p className="text-sm text-text-secondary">Total spend</p>
        <p className="text-3xl font-bold mt-1">{formatCurrency(totalSpend)}</p>
        <p className={`text-sm mt-1 ${pctChange > 0 ? 'text-red-500' : 'text-green-600'}`}>
          {pctChange > 0 ? '+' : ''}{pctChange.toFixed(0)}% vs previous period
        </p>
      </div>

      {/* Category breakdown */}
      <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
        <h3 className="text-sm font-medium text-text-secondary mb-4">By category</h3>
        {categoryBreakdown.length === 0 ? (
          <p className="text-sm text-text-secondary">No spending data for this period</p>
        ) : (
          categoryBreakdown.map(([cat, amount]) => {
            const budget = budgets.find(b => b.category === cat)
            const budgetPct = budget ? (amount / Number(budget.monthly_limit)) * 100 : 0
            return (
              <div key={cat} className="mb-3 last:mb-0">
                <div className="flex justify-between text-sm mb-1">
                  <span>{cat}</span>
                  <span className="font-medium">{formatCurrency(amount)}</span>
                </div>
                <div className="h-3 bg-surface rounded-full overflow-hidden relative">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(amount / maxCategory) * 100}%`,
                      backgroundColor: CATEGORY_COLORS[cat] || '#86868b',
                    }}
                  />
                  {budget && (
                    <div
                      className="absolute top-0 h-full w-0.5 bg-red-400"
                      style={{ left: `${Math.min(budgetPct, 100)}%` }}
                    />
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Necessity breakdown */}
      {necessityBreakdown.length > 0 && (
        <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
          <h3 className="text-sm font-medium text-text-secondary mb-4">By necessity</h3>
          {necessityBreakdown.map(([n, amount]) => (
            <div key={n} className="flex justify-between text-sm mb-2">
              <span>{NECESSITY_LABELS[n as keyof typeof NECESSITY_LABELS] || n}</span>
              <span className="font-medium">{formatCurrency(amount)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Monthly summary */}
      <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
        <h3 className="text-sm font-medium text-text-secondary mb-4">Monthly summary</h3>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Income', actual: monthIncome || monthlyIncome, target: monthlyIncome, color: 'text-green-600' },
            { label: 'Saved', actual: (monthIncome || monthlyIncome) * (savePct / 100), target: monthlyIncome * (savePct / 100), color: 'text-blue-600' },
            { label: 'Invested', actual: (monthIncome || monthlyIncome) * (investPct / 100), target: monthlyIncome * (investPct / 100), color: 'text-purple-600' },
            { label: 'Spent', actual: monthSpent, target: monthlyIncome * (spendPct / 100), color: 'text-orange-600' },
          ].map(item => (
            <div key={item.label} className="bg-surface rounded-xl p-3">
              <p className="text-xs text-text-secondary">{item.label}</p>
              <p className={`text-lg font-bold ${item.color}`}>{formatCurrency(item.actual)}</p>
              <p className="text-[10px] text-text-secondary">Target: {formatCurrency(item.target)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Subscriptions */}
      <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-medium text-text-secondary">Subscriptions</h3>
          <span className="text-lg font-bold">{formatCurrency(subTotal)}/mo</span>
        </div>
        {subscriptions.length === 0 ? (
          <p className="text-sm text-text-secondary">No subscriptions this month</p>
        ) : (
          subscriptions.map(s => (
            <div key={s.id} className="flex justify-between text-sm py-1.5 border-b border-border/50 last:border-0">
              <span>{s.where_name}</span>
              <span className="font-medium">{formatCurrency(Number(s.amount))}</span>
            </div>
          ))
        )}
      </div>

      {/* AI Insight */}
      {insight && (
        <div className="bg-card rounded-2xl p-5 shadow-sm mb-4 border-l-4 border-accent">
          <p className="text-sm italic text-text-secondary">{insight}</p>
        </div>
      )}
    </Layout>
  )
}
