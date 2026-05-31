import { useState, useEffect } from 'react'
import { analyticsApi } from '../services/api'
import StatsCard from '../components/StatsCard'
import LoadingSpinner from '../components/LoadingSpinner'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { Users, CheckCircle, XCircle, TrendingUp } from 'lucide-react'

const PIE_COLORS = ['#22c55e', '#ef4444', '#f59e0b']

export default function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [daily, setDaily] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      analyticsApi.summary(),
      analyticsApi.daily(7),
      analyticsApi.byCategory(),
    ])
      .then(([s, d, c]) => {
        setSummary(s.data)
        setDaily(d.data.daily)
        setCategories(c.data.categories.slice(0, 8))
      })
      .catch(() => {
        setSummary({
          total_leads: 0,
          messages_sent: 0,
          failed: 0,
          pending: 0,
          success_rate: 0,
        })
        setDaily([])
        setCategories([])
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingSpinner />

  const pieData = summary
    ? [
        { name: 'Sent', value: summary.messages_sent },
        { name: 'Failed', value: summary.failed },
        { name: 'Pending', value: summary.pending },
      ]
    : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">Real-time overview of your WhatsApp lead automation</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Total Leads" value={summary?.total_leads ?? 0} icon={Users} color="blue" />
        <StatsCard title="Messages Sent" value={summary?.messages_sent ?? 0} icon={CheckCircle} color="green" />
        <StatsCard title="Failed" value={summary?.failed ?? 0} icon={XCircle} color="red" />
        <StatsCard title="Success Rate" value={`${summary?.success_rate ?? 0}%`} icon={TrendingUp} color="purple" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-gray-800">Last 7 Days Activity</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={daily} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="sent" fill="#22c55e" name="Sent" radius={[3, 3, 0, 0]} />
              <Bar dataKey="failed" fill="#ef4444" name="Failed" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h2 className="mb-4 text-base font-semibold text-gray-800">Message Status</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
              >
                {pieData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i]} />
                ))}
              </Pie>
              <Legend iconSize={10} />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-4 text-base font-semibold text-gray-800">Top Product Categories</h2>
        <div className="space-y-2">
          {categories.length === 0 && (
            <p className="text-sm text-gray-400">No data yet</p>
          )}
          {categories.map((c) => {
            const pct = c.total ? Math.round((c.sent / c.total) * 100) : 0
            return (
              <div key={c.category} className="flex items-center gap-3">
                <div className="w-20 flex-shrink-0 truncate text-xs text-gray-600 sm:w-32">{c.category}</div>
                <div className="h-2 flex-1 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full bg-blue-500 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="w-16 flex-shrink-0 text-right text-xs text-gray-500">
                  {c.sent}/{c.total}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
