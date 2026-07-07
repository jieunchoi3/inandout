import { GoogleGenerativeAI } from '@google/generative-ai'
import type { CategoryBudget, Transaction } from '../types'

const apiKey = import.meta.env.VITE_GEMINI_API_KEY

export async function getGeminiInsight(prompt: string, context: string): Promise<string> {
  if (!apiKey) return 'Configure your Gemini API key to get insights.'
  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
    const result = await model.generateContent(`${context}\n\n${prompt}`)
    return result.response.text().trim()
  } catch {
    return 'Unable to generate insight right now.'
  }
}

export function buildAdviserContext(data: {
  monthlyIncome: number
  totalSpent: number
  topCategories: { category: string; amount: number }[]
  budgets: CategoryBudget[]
  budgetSpent: Record<string, number>
  netWorth: number
  daysSinceLastLog: number
}): string {
  const budgetLines = data.budgets.map(b => {
    const spent = data.budgetSpent[b.category] || 0
    const pct = b.monthly_limit > 0 ? ((spent / b.monthly_limit) * 100).toFixed(0) : '0'
    return `${b.category}: £${spent.toFixed(2)} / £${b.monthly_limit.toFixed(2)} (${pct}%)`
  }).join('\n')

  const topCats = data.topCategories
    .map(c => `${c.category}: £${c.amount.toFixed(2)}`)
    .join(', ')

  return `You are a personal finance adviser for the "In & Out." expense tracking app.
Tone: honest, direct, occasionally dry. Not mean, not sycophantic. Always reference real numbers. Max 80 words.

User financial snapshot:
- Monthly income: £${data.monthlyIncome.toFixed(2)}
- Spent this month: £${data.totalSpent.toFixed(2)}
- Top spending: ${topCats || 'none yet'}
- Category budgets:
${budgetLines || '  none set'}
- Net worth: £${data.netWorth.toFixed(2)}
- Days since last transaction logged: ${data.daysSinceLastLog}`
}

export function buildAnalysisInsight(
  transactions: Transaction[],
  periodLabel: string
): string {
  const outTx = transactions.filter(t => t.type === 'out')
  const total = outTx.reduce((s, t) => s + Number(t.amount), 0)
  const cats: Record<string, number> = {}
  outTx.forEach(t => {
    if (t.category) cats[t.category] = (cats[t.category] || 0) + Number(t.amount)
  })
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 3)
  return `Spending for ${periodLabel}: £${total.toFixed(2)} total. Top categories: ${top.map(([c, a]) => `${c} £${a.toFixed(2)}`).join(', ') || 'none'}. Give a dry, honest one-liner insight in max 20 words.`
}

export function buildHistoryInsight(
  spent: number,
  received: number,
  monthLabel: string
): string {
  return `For ${monthLabel}: spent £${spent.toFixed(2)}, received £${received.toFixed(2)}, net £${(received - spent).toFixed(2)}. Give a dry, honest one-liner in max 20 words.`
}
