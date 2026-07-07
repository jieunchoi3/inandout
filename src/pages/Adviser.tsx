import { useState, useEffect, useRef } from 'react'
import { Send } from 'lucide-react'
import { Layout } from '../components/Layout'
import { useAuth } from '../contexts/AuthContext'
import { useTransactions } from '../hooks/useTransactions'
import { useAssets } from '../hooks/useAssets'
import { useProfile, useBudgets } from '../hooks/useProfile'
import { supabase } from '../lib/supabase'
import { buildAdviserContext, getGeminiInsight } from '../lib/gemini'
import {
  computeNetWorth,
  getSpentThisMonth,
  getCategorySpent,
  getDaysSinceLastLog,
} from '../lib/calculations'
import type { ChatMessage } from '../types'

const QUICK_PROMPTS = [
  'How much did I spend on groceries this month?',
  'Am I on track with my budget?',
  'Where can I cut back?',
  'What are my top 3 categories?',
  'Will I stay within budget?',
  'How much on subscriptions?',
]

export function Adviser() {
  const { user } = useAuth()
  const { transactions } = useTransactions()
  const { assets } = useAssets()
  const { profile } = useProfile()
  const { budgets } = useBudgets()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from('chat_history')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (data) setMessages((data as ChatMessage[]).reverse())
        setInitialLoading(false)
      })
  }, [user])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const buildContext = () => {
    const monthlyIncome = Number(profile?.monthly_income || 0)
    const totalSpent = getSpentThisMonth(transactions)
    const netWorth = computeNetWorth(assets, transactions)
    const daysSince = getDaysSinceLastLog(transactions)

    const cats: Record<string, number> = {}
    transactions.filter(t => t.type === 'out').forEach(t => {
      if (t.category) cats[t.category] = (cats[t.category] || 0) + Number(t.amount)
    })
    const topCategories = Object.entries(cats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([category, amount]) => ({ category, amount }))

    const budgetSpent: Record<string, number> = {}
    budgets.forEach(b => {
      budgetSpent[b.category] = getCategorySpent(transactions, b.category)
    })

    return buildAdviserContext({
      monthlyIncome,
      totalSpent,
      topCategories,
      budgets,
      budgetSpent,
      netWorth,
      daysSinceLastLog: daysSince,
    })
  }

  const sendMessage = async (text: string) => {
    if (!text.trim() || !user || loading) return

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      user_id: user.id,
      role: 'user',
      content: text.trim(),
      created_at: new Date().toISOString(),
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    await supabase.from('chat_history').insert({
      user_id: user.id,
      role: 'user',
      content: text.trim(),
    })

    const context = buildContext()
    const response = await getGeminiInsight(text.trim(), context)

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      user_id: user.id,
      role: 'assistant',
      content: response,
      created_at: new Date().toISOString(),
    }

    setMessages(prev => [...prev, assistantMsg])
    setLoading(false)

    await supabase.from('chat_history').insert({
      user_id: user.id,
      role: 'assistant',
      content: response,
    })
  }

  return (
    <Layout showSettings={false}>
      <h1 className="text-2xl font-bold mb-4">Adviser</h1>

      {/* Quick prompts */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
        {QUICK_PROMPTS.map(p => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="px-3 py-2 bg-card rounded-full text-xs font-medium whitespace-nowrap shadow-sm hover:bg-gray-100 transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="space-y-4 mb-4 min-h-[50vh]">
        {initialLoading ? (
          <p className="text-sm text-text-secondary text-center py-8">Loading conversation...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">💬</p>
            <p className="text-sm text-text-secondary">Ask me anything about your finances</p>
          </div>
        ) : (
          messages.map(msg => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-accent text-white rounded-br-md'
                    : 'bg-card shadow-sm rounded-bl-md'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-card shadow-sm px-4 py-3 rounded-2xl rounded-bl-md text-sm text-text-secondary">
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="fixed bottom-20 left-0 right-0 px-4 max-w-lg mx-auto">
        <div className="flex gap-2 bg-card rounded-2xl shadow-lg p-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendMessage(input)}
            placeholder="Ask about your finances..."
            className="flex-1 px-3 py-2.5 text-sm outline-none bg-transparent"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || loading}
            className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center disabled:opacity-40"
          >
            <Send className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </Layout>
  )
}
