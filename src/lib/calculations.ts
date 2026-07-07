import type { Asset, Transaction } from '../types'

export function computeAccountBalance(asset: Asset, transactions: Transaction[]): number {
  const baseline = Number(asset.baseline_balance)
  const baselineDate = asset.baseline_date

  const relevant = transactions.filter(
    t => t.affects_networth && t.date >= baselineDate
  )

  let balance = baseline

  for (const t of relevant) {
    const amount = Number(t.amount)
    if (t.type === 'in' && t.linked_account_id === asset.id) {
      balance += amount
    } else if (t.type === 'out' && t.linked_account_id === asset.id) {
      balance -= amount
    } else if (t.type === 'transfer') {
      if (t.from_account === asset.name) balance -= amount
      if (t.to_account === asset.name) balance += amount
    }
  }

  return balance
}

export function computeNetWorth(assets: Asset[], transactions: Transaction[]): number {
  return assets.reduce((sum, asset) => sum + computeAccountBalance(asset, transactions), 0)
}

export function computeNetWorthHistory(
  assets: Asset[],
  transactions: Transaction[],
  months = 6
): { month: string; value: number }[] {
  const result: { month: string; value: number }[] = []
  const now = new Date()

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i + 1, 0)
    const endDate = d.toISOString().split('T')[0]
    const monthLabel = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })

    const filtered = transactions.filter(t => t.date <= endDate)
    const value = computeNetWorth(assets, filtered)
    result.push({ month: monthLabel, value })
  }

  return result
}

export function getSpentThisMonth(transactions: Transaction[]): number {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]

  return transactions
    .filter(t => t.type === 'out' && t.date >= start && t.date <= end)
    .reduce((s, t) => s + Number(t.amount), 0)
}

export function getCategorySpent(
  transactions: Transaction[],
  category: string,
  startDate?: string,
  endDate?: string
): number {
  return transactions
    .filter(t => {
      if (t.type !== 'out' || t.category !== category) return false
      if (startDate && t.date < startDate) return false
      if (endDate && t.date > endDate) return false
      return true
    })
    .reduce((s, t) => s + Number(t.amount), 0)
}

export function getSpendBudget(monthlyIncome: number, spendPct: number): number {
  return monthlyIncome * (spendPct / 100)
}

export function getPeriodDates(period: string): { start: string; end: string; prevStart: string; prevEnd: string } {
  const now = new Date()
  const end = now.toISOString().split('T')[0]
  let start: Date
  let prevStart: Date
  let prevEnd: Date

  switch (period) {
    case 'week':
      start = new Date(now.getTime() - 7 * 86400000)
      prevEnd = new Date(start.getTime() - 86400000)
      prevStart = new Date(prevEnd.getTime() - 7 * 86400000)
      break
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1)
      prevEnd = new Date(start.getTime() - 86400000)
      prevStart = new Date(prevEnd.getFullYear(), prevEnd.getMonth(), 1)
      break
    case '3months':
      start = new Date(now.getFullYear(), now.getMonth() - 3, 1)
      prevEnd = new Date(start.getTime() - 86400000)
      prevStart = new Date(prevEnd.getFullYear(), prevEnd.getMonth() - 3, 1)
      break
    case 'year':
      start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
      prevEnd = new Date(start.getTime() - 86400000)
      prevStart = new Date(prevEnd.getFullYear() - 1, prevEnd.getMonth(), prevEnd.getDate())
      break
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1)
      prevEnd = new Date(start.getTime() - 86400000)
      prevStart = new Date(prevEnd.getFullYear(), prevEnd.getMonth(), 1)
  }

  return {
    start: start.toISOString().split('T')[0],
    end,
    prevStart: prevStart.toISOString().split('T')[0],
    prevEnd: prevEnd.toISOString().split('T')[0],
  }
}

export function getDaysSinceLastLog(transactions: Transaction[]): number {
  if (transactions.length === 0) return 999
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date))
  const last = new Date(sorted[0].date)
  const now = new Date()
  return Math.floor((now.getTime() - last.getTime()) / 86400000)
}
