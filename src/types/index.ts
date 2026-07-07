export interface UserProfile {
  id: string
  user_id: string
  monthly_income: number
  currency: string
  save_pct: number
  invest_pct: number
  spend_pct: number
  created_at: string
}

export interface Asset {
  id: string
  user_id: string
  name: string
  baseline_balance: number
  baseline_date: string
  created_at: string
}

export interface Transaction {
  id: string
  user_id: string
  type: 'in' | 'out' | 'transfer'
  where_name: string
  item_name: string | null
  amount: number
  category: string | null
  date: string
  linked_account_id: string | null
  from_account: string | null
  to_account: string | null
  affects_networth: boolean
  is_sorted: boolean
  necessity: 'essential' | 'useful' | 'enjoyment' | 'impulse' | null
  created_at: string
}

export interface CategoryBudget {
  id: string
  user_id: string
  category: string
  monthly_limit: number
  created_at: string
}

export interface NoSpendDay {
  id: string
  user_id: string
  date: string
  created_at: string
}

export interface ChatMessage {
  id: string
  user_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface CustomCategory {
  id: string
  user_id: string
  name: string
  emoji: string
  type: 'in' | 'out'
  created_at: string
}

export interface AccountBalance {
  asset: Asset
  balance: number
}

export type TransactionType = 'in' | 'out' | 'transfer'
export type Period = 'week' | 'month' | '3months' | 'year'
export type HistoryPeriod = 'all' | '7d' | '30d' | '90d'
