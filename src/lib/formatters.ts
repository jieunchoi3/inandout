import { format, parseISO } from 'date-fns'

export function formatCurrency(amount: number, currency = 'GBP'): string {
  const symbol = currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€'
  const formatted = Math.abs(amount).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const prefix = amount < 0 ? '-' : ''
  return `${prefix}${symbol}${formatted}`
}

export function formatDate(dateStr: string): string {
  return format(parseISO(dateStr), 'EEEE d MMMM yyyy')
}

export function formatShortDate(dateStr: string): string {
  return format(parseISO(dateStr), 'd MMM yyyy')
}

export function formatMonthYear(dateStr: string): string {
  return format(parseISO(dateStr), 'MMMM yyyy')
}

export function formatTodayHeader(): string {
  return format(new Date(), 'EEEE d MMMM yyyy')
}

export function getBudgetColor(percentage: number): string {
  if (percentage >= 100) return 'bg-red-500'
  if (percentage >= 90) return 'bg-orange-500'
  if (percentage >= 70) return 'bg-amber-500'
  return 'bg-green-600'
}

export function getBudgetTextColor(percentage: number): string {
  if (percentage >= 100) return 'text-red-500'
  if (percentage >= 90) return 'text-orange-500'
  if (percentage >= 70) return 'text-amber-500'
  return 'text-green-600'
}
