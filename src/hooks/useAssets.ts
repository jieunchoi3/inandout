import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Asset } from '../types'

export function useAssets() {
  const { user } = useAuth()
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('assets')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at')

    if (!error && data) setAssets(data as Asset[])
    setLoading(false)
  }, [user])

  useEffect(() => { fetch() }, [fetch])

  const addAsset = async (name: string, baselineBalance: number, baselineDate: string) => {
    if (!user) return null
    const { data, error } = await supabase
      .from('assets')
      .insert({ user_id: user.id, name, baseline_balance: baselineBalance, baseline_date: baselineDate })
      .select()
      .single()

    if (error) throw error
    setAssets(prev => [...prev, data as Asset])
    return data as Asset
  }

  const updateAsset = async (id: string, updates: Partial<Asset>) => {
    const { data, error } = await supabase
      .from('assets')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    setAssets(prev => prev.map(a => a.id === id ? data as Asset : a))
    return data as Asset
  }

  const deleteAsset = async (id: string) => {
    const { error } = await supabase.from('assets').delete().eq('id', id)
    if (error) throw error
    setAssets(prev => prev.filter(a => a.id !== id))
  }

  return { assets, loading, fetch, addAsset, updateAsset, deleteAsset }
}
