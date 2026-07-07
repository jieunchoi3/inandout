import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { CategoryBudget, UserProfile } from '../types'

export function useProfile() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (error && error.code === 'PGRST116') {
      const { data: newProfile } = await supabase
        .from('user_profiles')
        .insert({ user_id: user.id })
        .select()
        .single()
      if (newProfile) setProfile(newProfile as UserProfile)
    } else if (data) {
      setProfile(data as UserProfile)
    }
    setLoading(false)
  }, [user])

  useEffect(() => { fetch() }, [fetch])

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return
    const { data, error } = await supabase
      .from('user_profiles')
      .update(updates)
      .eq('user_id', user.id)
      .select()
      .single()

    if (error) throw error
    setProfile(data as UserProfile)
    return data as UserProfile
  }

  return { profile, loading, fetch, updateProfile }
}

export function useBudgets() {
  const { user } = useAuth()
  const [budgets, setBudgets] = useState<CategoryBudget[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('category_budgets')
      .select('*')
      .eq('user_id', user.id)

    if (!error && data) setBudgets(data as CategoryBudget[])
    setLoading(false)
  }, [user])

  useEffect(() => { fetch() }, [fetch])

  const upsertBudget = async (category: string, monthlyLimit: number) => {
    if (!user) return
    const { data, error } = await supabase
      .from('category_budgets')
      .upsert({ user_id: user.id, category, monthly_limit: monthlyLimit }, { onConflict: 'user_id,category' })
      .select()
      .single()

    if (error) throw error
    setBudgets(prev => {
      const idx = prev.findIndex(b => b.category === category)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = data as CategoryBudget
        return next
      }
      return [...prev, data as CategoryBudget]
    })
  }

  const deleteBudget = async (id: string) => {
    const { error } = await supabase.from('category_budgets').delete().eq('id', id)
    if (error) throw error
    setBudgets(prev => prev.filter(b => b.id !== id))
  }

  return { budgets, loading, fetch, upsertBudget, deleteBudget }
}
