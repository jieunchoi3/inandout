import { useState, useEffect, useMemo } from 'react'
import { X } from 'lucide-react'
import { useLogSheet } from '../contexts/LogSheetContext'
import { useTransactions } from '../hooks/useTransactions'
import { useAssets } from '../hooks/useAssets'
import { useBudgets } from '../hooks/useProfile'
import { useToast } from '../contexts/ToastContext'
import { OUT_CATEGORIES, IN_CATEGORIES } from '../lib/constants'
import { getCategorySpent } from '../lib/calculations'
import type { TransactionType } from '../types'

export function LogTransactionSheet() {
  const { isOpen, closeLogSheet, editingId } = useLogSheet()
  const { transactions, addTransaction, updateTransaction } = useTransactions()
  const { assets } = useAssets()
  const { budgets } = useBudgets()
  const { showToast } = useToast()

  const [mode, setMode] = useState<TransactionType>('out')
  const [whereName, setWhereName] = useState('')
  const [itemName, setItemName] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [category, setCategory] = useState('')
  const [linkedAccountId, setLinkedAccountId] = useState('')
  const [fromAccount, setFromAccount] = useState('')
  const [toAccount, setToAccount] = useState('')
  const [affectsNetworth, setAffectsNetworth] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  const editing = editingId ? transactions.find(t => t.id === editingId) : null

  useEffect(() => {
    if (editing) {
      setMode(editing.type)
      setWhereName(editing.where_name)
      setItemName(editing.item_name || '')
      setAmount(String(editing.amount))
      setDate(editing.date)
      setCategory(editing.category || '')
      setLinkedAccountId(editing.linked_account_id || '')
      setFromAccount(editing.from_account || '')
      setToAccount(editing.to_account || '')
      setAffectsNetworth(editing.affects_networth)
    } else if (!isOpen) {
      resetForm()
    }
  }, [editing, isOpen])

  const resetForm = () => {
    setMode('out')
    setWhereName('')
    setItemName('')
    setAmount('')
    setDate(new Date().toISOString().split('T')[0])
    setCategory('')
    setLinkedAccountId('')
    setFromAccount('')
    setToAccount('')
    setAffectsNetworth(true)
  }

  const pastMerchants = useMemo(() => {
    const names = new Set<string>()
    transactions.forEach(t => { if (t.where_name) names.add(t.where_name) })
    return Array.from(names)
  }, [transactions])

  const suggestions = useMemo(() => {
    if (!whereName) return pastMerchants.slice(0, 8)
    return pastMerchants.filter(m => m.toLowerCase().includes(whereName.toLowerCase())).slice(0, 8)
  }, [whereName, pastMerchants])

  const handleMerchantSelect = (name: string) => {
    setWhereName(name)
    setShowSuggestions(false)
    const last = transactions.find(t => t.where_name === name && t.category)
    if (last?.category) setCategory(last.category)
  }

  const categories = mode === 'in' ? IN_CATEGORIES : OUT_CATEGORIES

  const handleSubmit = async () => {
    if (!whereName.trim() && mode !== 'transfer') return
    if (!amount || Number(amount) <= 0) return
    if (mode === 'in' && !linkedAccountId) {
      showToast('Please select an account for income', 'error')
      return
    }
    if (mode === 'transfer' && (!fromAccount || !toAccount)) {
      showToast('Please select both accounts', 'error')
      return
    }

    setSaving(true)
    try {
      const txData = {
        type: mode,
        where_name: mode === 'transfer' ? `Transfer: ${fromAccount} → ${toAccount}` : whereName.trim(),
        item_name: itemName.trim() || null,
        amount: Number(amount),
        category: mode === 'transfer' ? null : category || null,
        date,
        linked_account_id: mode === 'transfer' ? null : linkedAccountId || null,
        from_account: mode === 'transfer' ? fromAccount : null,
        to_account: mode === 'transfer' ? toAccount : null,
        affects_networth: affectsNetworth,
        is_sorted: mode === 'out' ? !!category : true,
        necessity: null,
      }

      if (editing) {
        await updateTransaction(editing.id, txData)
        showToast('Transaction updated')
      } else {
        await addTransaction(txData)

        if (mode === 'out' && category) {
          const budget = budgets.find(b => b.category === category)
          if (budget) {
            const spent = getCategorySpent(transactions, category) + Number(amount)
            const pct = (spent / Number(budget.monthly_limit)) * 100
            if (pct >= 100) showToast(`Over budget for ${category}!`, 'error')
            else if (pct >= 80) showToast(`${category} is at ${pct.toFixed(0)}% of budget`, 'warning')
          }
        }
        showToast('Transaction logged')
      }
      closeLogSheet()
      resetForm()
    } catch {
      showToast('Failed to save transaction', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="sheet-backdrop absolute inset-0" onClick={closeLogSheet} />
      <div className="relative w-full max-w-lg bg-card rounded-t-3xl animate-slide-up max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-card z-10 px-5 pt-5 pb-3 border-b border-border/50">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{editing ? 'Edit' : 'Log'} Transaction</h2>
            <button onClick={closeLogSheet} className="w-8 h-8 flex items-center justify-center rounded-full bg-surface">
              <X className="w-4 h-4" />
            </button>
          </div>

          {!editing && (
            <div className="flex bg-surface rounded-xl p-1">
              {(['out', 'in', 'transfer'] as TransactionType[]).map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setCategory('') }}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors capitalize ${
                    mode === m ? 'bg-card shadow-sm text-text' : 'text-text-secondary'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-4 space-y-5">
          {mode !== 'transfer' ? (
            <>
              <div className="relative">
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">
                  {mode === 'in' ? 'Source' : 'Where'}
                </label>
                <input
                  type="text"
                  value={whereName}
                  onChange={e => { setWhereName(e.target.value); setShowSuggestions(true) }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder={mode === 'in' ? 'e.g. Employer' : 'e.g. Tesco'}
                  className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none focus:ring-2 focus:ring-accent/30"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-card rounded-xl shadow-lg border border-border z-20 max-h-40 overflow-y-auto">
                    {suggestions.map(s => (
                      <button
                        key={s}
                        onClick={() => handleMerchantSelect(s)}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-surface transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {mode === 'out' && (
                <div>
                  <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">What (optional)</label>
                  <input
                    type="text"
                    value={itemName}
                    onChange={e => setItemName(e.target.value)}
                    placeholder="e.g. Coffee and pastry"
                    className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none focus:ring-2 focus:ring-accent/30"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">How much</label>
                <div className="relative mt-1">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary font-medium">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-8 pr-4 py-3 bg-surface rounded-xl text-base outline-none focus:ring-2 focus:ring-accent/30"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none focus:ring-2 focus:ring-accent/30"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide mb-2 block">Category</label>
                <div className="flex flex-wrap gap-2">
                  {categories.map(c => (
                    <button
                      key={c.name}
                      onClick={() => setCategory(c.name)}
                      className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                        category === c.name
                          ? 'bg-accent text-white'
                          : 'bg-surface text-text hover:bg-gray-200'
                      }`}
                    >
                      {c.emoji} {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm">Count towards net worth</span>
                <button
                  onClick={() => setAffectsNetworth(!affectsNetworth)}
                  className={`w-12 h-7 rounded-full transition-colors relative ${affectsNetworth ? 'bg-accent' : 'bg-gray-300'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-1 transition-transform shadow-sm ${affectsNetworth ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">
                  Which account? {mode === 'in' ? '(required)' : '(optional)'}
                </label>
                <select
                  value={linkedAccountId}
                  onChange={e => setLinkedAccountId(e.target.value)}
                  className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none focus:ring-2 focus:ring-accent/30"
                >
                  <option value="">Select account</option>
                  {assets.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">Amount</label>
                <div className="relative mt-1">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary font-medium">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-8 pr-4 py-3 bg-surface rounded-xl text-base outline-none focus:ring-2 focus:ring-accent/30"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">From</label>
                <select
                  value={fromAccount}
                  onChange={e => setFromAccount(e.target.value)}
                  className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none"
                >
                  <option value="">Select account</option>
                  {assets.map(a => (
                    <option key={a.id} value={a.name}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">To</label>
                <select
                  value={toAccount}
                  onChange={e => setToAccount(e.target.value)}
                  className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none"
                >
                  <option value="">Select account</option>
                  {assets.map(a => (
                    <option key={a.id} value={a.name}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-text-secondary uppercase tracking-wide">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full mt-1 px-4 py-3 bg-surface rounded-xl text-base outline-none"
                />
              </div>
            </>
          )}

          <button
            onClick={handleSubmit}
            disabled={saving}
            className="w-full py-4 bg-accent text-white rounded-2xl font-semibold text-base shadow-lg shadow-accent/20 disabled:opacity-50 transition-opacity"
          >
            {saving ? 'Saving...' : editing ? 'UPDATE' : 'LOG IT'}
          </button>
        </div>
      </div>
    </div>
  )
}
