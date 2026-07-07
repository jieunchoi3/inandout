import { X } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '../lib/formatters'

interface NetWorthModalProps {
  isOpen: boolean
  onClose: () => void
  history: { month: string; value: number }[]
  totalNetWorth: number
}

export function NetWorthModal({ isOpen, onClose, history, totalNetWorth }: NetWorthModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="sheet-backdrop absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-card rounded-t-3xl animate-slide-up p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold">Net Worth Growth</h2>
            <p className="text-2xl font-bold mt-1">{formatCurrency(totalNetWorth)}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-surface">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history}>
              <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#86868b" />
              <YAxis
                tick={{ fontSize: 12 }}
                stroke="#86868b"
                tickFormatter={v => `£${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(value) => [formatCurrency(Number(value)), 'Net Worth']}
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
              />
              <Line type="monotone" dataKey="value" stroke="#0071e3" strokeWidth={2.5} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <p className="text-xs text-text-secondary text-center mt-4">Last 6 months</p>
      </div>
    </div>
  )
}
