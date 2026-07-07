import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import { ChevronRight } from 'lucide-react'
import { Layout } from '../components/Layout'
import { NetWorthModal } from '../components/NetWorthModal'
import { CardSkeleton, ListSkeleton } from '../components/LoadingSkeleton'
import { useTransactions } from '../hooks/useTransactions'
import { useAssets } from '../hooks/useAssets'
import { useProfile, useBudgets } from '../hooks/useProfile'
import {
  computeAccountBalance,
  computeNetWorth,
  computeNetWorthHistory,
  getSpentThisMonth,
  getCategorySpent,
  getSpendBudget,
} from '../lib/calculations'
import { formatCurrency, formatTodayHeader, getBudgetColor, getBudgetTextColor } from '../lib/formatters'
import { getCategoryEmoji } from '../lib/constants'
import { formatShortDate } from '../lib/formatters'

const CHART_COLORS = ['#0071e3', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5ac8fa']

export function Home() {
  const { transactions, loading: txLoading } = useTransactions()
  const { assets, loading: assetsLoading } = useAssets()
  const { profile, loading: profileLoading } = useProfile()
  const { budgets, loading: budgetsLoading } = useBudgets()
  const [showNetWorth, setShowNetWorth] = useState(false)

  const loading = txLoading || assetsLoading || profileLoading || budgetsLoading

  const accountBalances = assets.map(a => ({
    asset: a,
    balance: computeAccountBalance(a, transactions),
  }))

  const totalNetWorth = computeNetWorth(assets, transactions)
  const netWorthHistory = computeNetWorthHistory(assets, transactions)

  const monthlyIncome = Number(profile?.monthly_income || 0)
  const spendPct = Number(profile?.spend_pct || 70)
  const spendBudget = getSpendBudget(monthlyIncome, spendPct)
  const totalSpent = getSpentThisMonth(transactions)

  const totalAllocated = budgets.reduce((s, b) => s + Number(b.monthly_limit), 0)
  const unallocated = spendBudget - totalAllocated

  const unsorted = transactions.filter(t => !t.is_sorted && t.type === 'out')
  const recent = transactions.slice(0, 5)

  const pieData = accountBalances
    .filter(a => a.balance > 0)
    .map(a => ({ name: a.asset.name, value: a.balance }))

  if (loading) {
    return (
      <Layout>
        <SkeletonHeader />
        <div className="space-y-4 mt-6">
          <CardSkeleton />
          <CardSkeleton />
          <ListSkeleton />
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">In & Out.</h1>
        <p className="text-text-secondary text-sm mt-0.5">{formatTodayHeader()}</p>
      </header>

      {/* Net Worth Card */}
      <button
        onClick={() => setShowNetWorth(true)}
        className="w-full bg-card rounded-2xl p-5 shadow-sm text-left mb-4 active:scale-[0.98] transition-transform"
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-text-secondary">Net Worth</span>
          <ChevronRight className="w-4 h-4 text-text-secondary" />
        </div>
        <p className="text-3xl font-bold tracking-tight mb-4">{formatCurrency(totalNetWorth)}</p>

        {pieData.length > 0 && (
          <div className="flex items-center gap-4">
            <div className="w-24 h-24">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={28} outerRadius={44} dataKey="value" stroke="none">
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-1.5">
              {accountBalances.map((a, i) => (
                <div key={a.asset.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span>{a.asset.name}</span>
                  </div>
                  <span className="font-medium">{formatCurrency(a.balance)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {assets.length === 0 && (
          <p className="text-sm text-text-secondary">Add accounts in Settings to track net worth</p>
        )}
      </button>

      {/* Spending Limits */}
      <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-medium text-text-secondary">Spending Limits</span>
          <Link to="/settings" className="text-sm text-accent font-medium">Edit limits</Link>
        </div>

        <div className="mb-4">
          <div className="flex justify-between text-sm mb-1.5">
            <span>Overall</span>
            <span className="font-medium">{formatCurrency(totalSpent)} / {formatCurrency(spendBudget)}</span>
          </div>
          <div className="h-2.5 bg-surface rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getBudgetColor(spendBudget > 0 ? (totalSpent / spendBudget) * 100 : 0)} ${(totalSpent / spendBudget) * 100 >= 100 ? 'animate-pulse-budget' : ''}`}
              style={{ width: `${Math.min((totalSpent / (spendBudget || 1)) * 100, 100)}%` }}
            />
          </div>
        </div>

        {budgets.map(b => {
          const spent = getCategorySpent(transactions, b.category)
          const pct = Number(b.monthly_limit) > 0 ? (spent / Number(b.monthly_limit)) * 100 : 0
          return (
            <div key={b.id} className="mb-3 last:mb-0">
              <div className="flex justify-between text-sm mb-1">
                <span>{b.category}</span>
                <span className={`font-medium ${getBudgetTextColor(pct)}`}>
                  {formatCurrency(spent)} / {formatCurrency(Number(b.monthly_limit))}
                </span>
              </div>
              <div className="h-2 bg-surface rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${getBudgetColor(pct)} ${pct >= 100 ? 'animate-pulse-budget' : ''}`}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
            </div>
          )
        })}

        {budgets.length === 0 && (
          <p className="text-sm text-text-secondary">No category limits set yet</p>
        )}

        {spendBudget > 0 && (
          <p className="text-xs text-text-secondary mt-3">
            Unallocated: {formatCurrency(Math.max(unallocated, 0))}
          </p>
        )}
      </div>

      {/* Uncategorised Alert */}
      {unsorted.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-4 flex items-center justify-between">
          <span className="text-sm font-medium">{unsorted.length} payment{unsorted.length > 1 ? 's' : ''} need sorting</span>
          <Link to="/sort" className="px-4 py-2 bg-amber-500 text-white rounded-full text-sm font-medium">
            Sort
          </Link>
        </div>
      )}

      {/* Recent Transactions */}
      <div className="bg-card rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-medium text-text-secondary mb-4">Recent</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-text-secondary text-center py-6">No transactions yet. Tap + to log one.</p>
        ) : (
          <div className="space-y-3">
            {recent.map(tx => (
              <div key={tx.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-lg">{getCategoryEmoji(tx.category)}</span>
                  <div>
                    <p className="text-sm font-medium">{tx.where_name}</p>
                    <p className="text-xs text-text-secondary">{tx.category || tx.type} · {formatShortDate(tx.date)}</p>
                  </div>
                </div>
                <span className={`text-sm font-semibold ${tx.type === 'in' ? 'text-green-600' : ''}`}>
                  {tx.type === 'in' ? '+' : '-'}{formatCurrency(Number(tx.amount))}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <NetWorthModal
        isOpen={showNetWorth}
        onClose={() => setShowNetWorth(false)}
        history={netWorthHistory}
        totalNetWorth={totalNetWorth}
      />
    </Layout>
  )
}

function SkeletonHeader() {
  return (
    <header className="mb-6">
      <div className="h-8 w-32 bg-gray-200 rounded animate-pulse" />
      <div className="h-4 w-48 bg-gray-200 rounded animate-pulse mt-2" />
    </header>
  )
}
