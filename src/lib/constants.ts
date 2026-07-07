export const OUT_CATEGORIES = [
  { name: 'Cafe', emoji: '☕' },
  { name: 'Groceries', emoji: '🛒' },
  { name: 'Eating out', emoji: '🍜' },
  { name: 'Shopping', emoji: '👗' },
  { name: 'Transport', emoji: '🚇' },
  { name: 'Subscription', emoji: '🔄' },
  { name: 'Travel', emoji: '✈️' },
  { name: 'Health', emoji: '💊' },
  { name: 'Beauty', emoji: '🧴' },
  { name: 'Entertainment', emoji: '🎮' },
  { name: 'Education', emoji: '📚' },
  { name: 'Impulse', emoji: '🎲' },
] as const

export const IN_CATEGORIES = [
  { name: 'Salary', emoji: '💰' },
  { name: 'Side hustle', emoji: '💼' },
  { name: 'Allowance', emoji: '🎁' },
  { name: 'Other', emoji: '📦' },
] as const

export const DEFAULT_OUT_NAMES = OUT_CATEGORIES.map(c => c.name)
export const DEFAULT_IN_NAMES = IN_CATEGORIES.map(c => c.name)

export function getCategoryEmoji(category: string | null): string {
  if (!category) return '❓'
  const all = [...OUT_CATEGORIES, ...IN_CATEGORIES]
  const found = all.find(c => c.name === category)
  return found?.emoji ?? '📌'
}

export const NECESSITY_LABELS = {
  essential: 'Essential',
  useful: 'Useful',
  enjoyment: 'Enjoyment',
  impulse: 'Impulse',
} as const
