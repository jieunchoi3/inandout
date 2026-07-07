import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useProfile, useBudgets } from '../hooks/useProfile'
import { useAssets } from '../hooks/useAssets'
import { useTransactions } from '../hooks/useTransactions'
import { useToast } from '../contexts/ToastContext'
import { supabase } from '../lib/supabase'
import { computeAccountBalance, getSpendBudget } from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'
import { OUT_CATEGORIES, IN_CATEGORIES } from '../lib/constants'

export function Settings() {
  const navigate = useNavigate()
  const { signOut, user } = useAuth()
  const { profile, updateProfile } = useProfile()
  const { budgets, upsertBudget, deleteBudget } = useBudgets()
  const { assets, addAsset, updateAsset } = useAssets()
  const { transactions } = useTransactions()
  const { showToast } = useToast()

  const [newAccountName, setNewAccountName] = useState('')
  const [newAccountBalance, setNewAccountBalance] = useState('')
  const [newCategoryName, setNewCategoryName] = useState('')
  const [budgetInputs, setBudgetInputs] = useState<Record<string, string>>({})
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const monthlyIncome = Number(profile?.monthly_income || 0)
  const savePct = Number(profile?.save_pct || 20)
  const investPct = Number(profile?.invest_pct || 10)
  const spendPct = 100 - savePct - investPct
  const spendBudget = getSpendBudget(monthlyIncome, spendPct)
  const totalAllocated = budgets.reduce((s, b) => s + Number(b.monthly_limit), 0)

  const handleIncomeChange = async (value: number) => {
    try {
      await updateProfile({ monthly_income: value })
      showToast('Income updated')
    } catch {
      showToast('Failed to update', 'error')
    }
  }

  const handleAllocationChange = async (save: number, invest: number) => {
    const spend = 100 - save - invest
    if (spend < 0) return
    try {
      await updateProfile({ save_pct: save, invest_pct: invest, spend_pct: spend })
    } catch {
      showToast('Failed to update', 'error')
    }
  }

  const handleAddAccount = async () => {
    if (!newAccountName.trim()) return
    try {
      await addAsset(newAccountName.trim(), Number(newAccountBalance) || 0, new Date().toISOString().split('T')[0])
      setNewAccountName('')
      setNewAccountBalance('')
      showToast('Account added')
    } catch {
      showToast('Failed to add account', 'error')
    }
  }

  const handleBudgetSave = async (category: string) => {
    const limit = Number(budgetInputs[category])
    if (!limit || limit <= 0) return
    try {
      await upsertBudget(category, limit)
      showToast(`${category} budget set`)
    } catch {
      showToast('Failed to set budget', 'error')
    }
  }

  const handleExportCSV = () => {
    const headers = ['Date', 'Type', 'Where', 'What', 'Amount', 'Category', 'Account']
    const rows = transactions.map(t => [
      t.date, t.type, t.where_name, t.item_name || '', t.amount, t.category || '', t.linked_account_id || '',
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'in-and-out-transactions.csv'
    a.click()
    showToast('CSV exported')
  }

  const handleDeleteAll = async () => {
    if (!user) return
    try {
      await supabase.from('transactions').delete().eq('user_id', user.id)
      await supabase.from('assets').delete().eq('user_id', user.id)
      await supabase.from('category_budgets').delete().eq('user_id', user.id)
      await supabase.from('chat_history').delete().eq('user_id', user.id)
      await supabase.from('no_spend_days').delete().eq('user_id', user.id)
      showToast('All data deleted')
      setShowDeleteConfirm(false)
      window.location.reload()
    } catch {
      showToast('Failed to delete data', 'error')
    }
  }

  const subscriptions = transactions.filter(t => t.category === 'Subscription' && t.type === 'out')
  const subByMerchant: Record<string, number> = {}
  subscriptions.forEach(s => {
    subByMerchant[s.where_name] = (subByMerchant[s.where_name] || 0) + Number(s.amount)
  })

  return (
    <div className="min-h-screen bg-surface pb-8">
      <div className="max-w-lg mx-auto px-4 pt-6">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-accent text-sm font-medium mb-6">
          <ChevronLeft className="w-4 h-4" /> Back
        </button>

        <h1 className="text-2xl font-bold mb-6">Settings</h1>

        {/* Profile */}
        <Section title="Profile">
          <Field label="Monthly income">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary">£</span>
              <input
                type="number"
                defaultValue={monthlyIncome}
                onBlur={e => handleIncomeChange(Number(e.target.value))}
                className="w-full pl-7 pr-3 py-2.5 bg-surface rounded-xl text-sm outline-none"
              />
            </div>
          </Field>
          <Field label="Currency">
            <select
              defaultValue={profile?.currency || 'GBP'}
              onChange={e => updateProfile({ currency: e.target.value })}
              className="w-full px-3 py-2.5 bg-surface rounded-xl text-sm outline-none"
            >
              <option value="GBP">£ GBP</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </select>
          </Field>
        </Section>

        {/* Assets */}
        <Section title="Assets / Accounts">
          {assets.map(a => {
            const balance = computeAccountBalance(a, transactions)
            return (
              <div key={a.id} className="flex items-center justify-between py-2 border-b border-border/50">
                <div>
                  <p className="text-sm font-medium">{a.name}</p>
                  <p className="text-xs text-text-secondary">{formatCurrency(balance)}</p>
                </div>
                <button
                  onClick={async () => {
                    const val = prompt('Set baseline balance:', String(a.baseline_balance))
                    if (val !== null) {
                      await updateAsset(a.id, { baseline_balance: Number(val), baseline_date: new Date().toISOString().split('T')[0] })
                      showToast('Baseline updated')
                    }
                  }}
                  className="text-xs text-accent font-medium"
                >
                  Edit
                </button>
              </div>
            )
          })}
          <div className="flex gap-2 mt-3">
            <input
              type="text"
              value={newAccountName}
              onChange={e => setNewAccountName(e.target.value)}
              placeholder="Account name"
              className="flex-1 px-3 py-2 bg-surface rounded-xl text-sm outline-none"
            />
            <input
              type="number"
              value={newAccountBalance}
              onChange={e => setNewAccountBalance(e.target.value)}
              placeholder="Balance"
              className="w-24 px-3 py-2 bg-surface rounded-xl text-sm outline-none"
            />
            <button onClick={handleAddAccount} className="p-2 bg-accent rounded-xl text-white">
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </Section>

        {/* Spending Limits */}
        <Section title="Spending Limits">
          <p className="text-sm text-text-secondary mb-3">
            Total budget: {formatCurrency(spendBudget)} · Allocated: {formatCurrency(totalAllocated)}
          </p>
          {totalAllocated > spendBudget && (
            <p className="text-xs text-red-500 mb-3">Over-allocated by {formatCurrency(totalAllocated - spendBudget)}</p>
          )}
          {OUT_CATEGORIES.map(c => {
            const existing = budgets.find(b => b.category === c.name)
            return (
              <div key={c.name} className="flex items-center gap-2 mb-2">
                <span className="text-sm w-28 truncate">{c.emoji} {c.name}</span>
                <div className="relative flex-1">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-text-secondary">£</span>
                  <input
                    type="number"
                    defaultValue={existing?.monthly_limit || ''}
                    onChange={e => setBudgetInputs(prev => ({ ...prev, [c.name]: e.target.value }))}
                    onBlur={() => handleBudgetSave(c.name)}
                    placeholder="0"
                    className="w-full pl-6 pr-2 py-1.5 bg-surface rounded-lg text-sm outline-none"
                  />
                </div>
                {existing && (
                  <button onClick={() => deleteBudget(existing.id)} className="text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )
          })}
          <p className="text-xs text-text-secondary mt-2">
            Unallocated: {formatCurrency(Math.max(spendBudget - totalAllocated, 0))}
          </p>
        </Section>

        {/* Income Allocation */}
        <Section title="Income Allocation">
          <AllocationSlider
            label="Save"
            value={savePct}
            amount={monthlyIncome * (savePct / 100)}
            onChange={v => handleAllocationChange(v, investPct)}
          />
          <AllocationSlider
            label="Invest"
            value={investPct}
            amount={monthlyIncome * (investPct / 100)}
            onChange={v => handleAllocationChange(savePct, v)}
          />
          <div className="flex justify-between text-sm mt-2">
            <span className="text-text-secondary">Spend (auto)</span>
            <span className="font-medium">{spendPct}% · {formatCurrency(monthlyIncome * (spendPct / 100))}</span>
          </div>
        </Section>

        {/* Categories */}
        <Section title="Categories">
          <div className="flex flex-wrap gap-2 mb-3">
            {[...OUT_CATEGORIES, ...IN_CATEGORIES].map(c => (
              <span key={c.name} className="px-3 py-1 bg-surface rounded-full text-xs">
                {c.emoji} {c.name}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={e => setNewCategoryName(e.target.value)}
              placeholder="Custom category name"
              className="flex-1 px-3 py-2 bg-surface rounded-xl text-sm outline-none"
            />
            <button
              onClick={async () => {
                if (!newCategoryName.trim() || !user) return
                await supabase.from('custom_categories').insert({
                  user_id: user.id, name: newCategoryName.trim(), type: 'out',
                })
                setNewCategoryName('')
                showToast('Category added')
              }}
              className="px-3 py-2 bg-accent text-white rounded-xl text-sm"
            >
              Add
            </button>
          </div>
        </Section>

        {/* Subscriptions */}
        <Section title="Subscriptions">
          {Object.keys(subByMerchant).length === 0 ? (
            <p className="text-sm text-text-secondary">No subscriptions logged</p>
          ) : (
            <>
              {Object.entries(subByMerchant).map(([name, total]) => (
                <div key={name} className="flex justify-between text-sm py-1.5">
                  <span>{name}</span>
                  <span className="font-medium">{formatCurrency(total)}</span>
                </div>
              ))}
              <p className="text-sm font-bold mt-2 pt-2 border-t border-border">
                Total: {formatCurrency(Object.values(subByMerchant).reduce((s, v) => s + v, 0))}/mo
              </p>
            </>
          )}
        </Section>

        {/* Data */}
        <Section title="Data">
          <button onClick={handleExportCSV} className="w-full py-3 bg-surface rounded-xl text-sm font-medium mb-2">
            Export transactions as CSV
          </button>
          {!showDeleteConfirm ? (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full py-3 text-red-500 rounded-xl text-sm font-medium"
            >
              Delete all data
            </button>
          ) : (
            <div className="bg-red-50 rounded-xl p-4">
              <p className="text-sm text-red-600 mb-3">This cannot be undone. All transactions, accounts, and budgets will be deleted.</p>
              <div className="flex gap-2">
                <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 py-2 bg-surface rounded-lg text-sm">Cancel</button>
                <button onClick={handleDeleteAll} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm">Delete everything</button>
              </div>
            </div>
          )}
        </Section>

        {/* Sign Out */}
        <button
          onClick={async () => { await signOut(); navigate('/login') }}
          className="w-full py-4 text-red-500 font-medium text-sm mt-4"
        >
          Sign Out
        </button>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card rounded-2xl p-5 shadow-sm mb-4">
      <h3 className="text-sm font-semibold text-text-secondary uppercase tracking-wide mb-4">{title}</h3>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 last:mb-0">
      <label className="text-xs text-text-secondary mb-1 block">{label}</label>
      {children}
    </div>
  )
}

function AllocationSlider({
  label, value, amount, onChange,
}: {
  label: string; value: number; amount: number; onChange: (v: number) => void
}) {
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm mb-1">
        <span>{label}</span>
        <span className="font-medium">{value}% · {formatCurrency(amount)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={80}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-accent"
      />
    </div>
  )
}
