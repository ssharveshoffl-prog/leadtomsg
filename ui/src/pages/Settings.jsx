import { useState, useEffect, useRef } from 'react'
import { settingsApi, whatsappApi } from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import {
  Save, Building2, Smartphone, CheckCircle2,
  Loader2, QrCode, RefreshCw, WifiOff,
} from 'lucide-react'

const COMPANY_KEYS = [
  { key: 'company_name',    label: 'Company Name',    placeholder: 'Your Company Name' },
  { key: 'company_phone',   label: 'Phone Number',    placeholder: '+91-XXXXXXXXXX' },
  { key: 'company_email',   label: 'Email Address',   placeholder: 'info@yourcompany.com' },
  { key: 'company_address', label: 'Address',         placeholder: '123 Street, City, State' },
  { key: 'company_website', label: 'Website',         placeholder: 'https://yourcompany.com' },
]

// ── WhatsApp Connection Card ─────────────────────────────────────────────────
function WhatsAppCard() {
  const [status, setStatus] = useState('loading')   // loading | qr | ready | disconnected
  const [qr, setQr] = useState(null)
  const [disconnecting, setDisconnecting] = useState(false)
  const pollRef = useRef(null)

  const poll = async () => {
    try {
      const r = await whatsappApi.status()
      const s = r.data.status
      setStatus(s)
      if (s === 'qr') {
        const qrR = await whatsappApi.qr().catch(() => null)
        setQr(qrR?.data?.qr || null)
      } else {
        setQr(null)
      }
    } catch {
      setStatus('disconnected')
    }
  }

  useEffect(() => {
    poll()
    pollRef.current = setInterval(poll, 3000)
    return () => clearInterval(pollRef.current)
  }, [])

  const handleDisconnect = async () => {
    setDisconnecting(true)
    try {
      await whatsappApi.disconnect()
      toast.success('Disconnecting — new QR will appear shortly')
      setStatus('loading')
    } finally {
      setDisconnecting(false)
    }
  }

  const statusConfig = {
    loading:      { color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', dot: 'bg-amber-400', label: 'Starting…' },
    qr:           { color: 'text-blue-700',  bg: 'bg-blue-50 border-blue-200',   dot: 'bg-blue-400',  label: 'Scan QR to connect' },
    ready:        { color: 'text-green-700', bg: 'bg-green-50 border-green-200', dot: 'bg-green-500', label: 'Connected' },
    disconnected: { color: 'text-red-600',   bg: 'bg-red-50 border-red-200',     dot: 'bg-red-400',   label: 'Disconnected' },
  }
  const cfg = statusConfig[status] || statusConfig.loading

  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
        <Smartphone className="h-4 w-4 text-green-600" />
        <h2 className="font-semibold text-gray-800">WhatsApp Connection</h2>
      </div>

      {/* Status badge */}
      <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${cfg.bg} ${cfg.color}`}>
        <span className={`h-2 w-2 rounded-full ${cfg.dot} ${status === 'loading' ? 'animate-pulse' : ''}`} />
        {cfg.label}
      </div>

      {/* QR code */}
      {status === 'qr' && (
        <div className="space-y-3">
          {qr ? (
            <div className="flex flex-col items-center gap-3">
              <img src={qr} alt="WhatsApp QR Code" className="h-56 w-56 rounded-xl border border-gray-200 shadow-sm" />
              <p className="text-center text-sm text-gray-600">
                Open WhatsApp on your phone → <strong>Linked Devices</strong> → <strong>Link a Device</strong> → scan this code
              </p>
              <p className="text-xs text-gray-400">QR refreshes automatically every ~20 seconds</p>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading QR code…
            </div>
          )}
        </div>
      )}

      {/* Connected state */}
      {status === 'ready' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            WhatsApp is connected. Messages will be sent from your linked number.
          </div>
          <button onClick={handleDisconnect} disabled={disconnecting}
            className="btn-secondary gap-2 text-sm text-red-600 border-red-200 hover:bg-red-50">
            {disconnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <WifiOff className="h-4 w-4" />}
            Disconnect
          </button>
        </div>
      )}

      {/* Disconnected state */}
      {status === 'disconnected' && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <WifiOff className="h-4 w-4 flex-shrink-0" />
          Not connected. Reconnecting automatically…
        </div>
      )}

      {/* How-to hint */}
      <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500 space-y-1">
        <p className="font-medium text-gray-600">How it works</p>
        <p>Messages are sent from your personal WhatsApp number — no business account or API key needed.</p>
        <p>Session is saved so you only need to scan once. If you change phones, click Disconnect to re-scan.</p>
      </div>
    </div>
  )
}

// ── Main Settings Page ───────────────────────────────────────────────────────
export default function Settings() {
  const [settings, setSettings] = useState({})
  const [local, setLocal] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    settingsApi.getAll().then(r => {
      setSettings(r.data)
      const vals = {}
      Object.entries(r.data).forEach(([k, v]) => { vals[k] = v.value || '' })
      setLocal(vals)
    }).finally(() => setLoading(false))
  }, [])

  const set = (k, v) => setLocal(s => ({ ...s, [k]: v }))

  const handleSave = async () => {
    setSaving(true)
    try {
      const updates = {}
      COMPANY_KEYS.forEach(({ key }) => { updates[key] = local[key] || '' })
      await settingsApi.update(updates)
      toast.success('Settings saved')
    } finally { setSaving(false) }
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="mt-0.5 text-sm text-gray-500">WhatsApp connection and company details</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      {/* WhatsApp QR connection */}
      <WhatsAppCard />

      {/* Company info */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
          <Building2 className="h-4 w-4 text-blue-600" />
          <h2 className="font-semibold text-gray-800">Company Info</h2>
          <span className="text-xs text-gray-400">— shown on PDFs and WhatsApp messages</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {COMPANY_KEYS.map(({ key, label, placeholder }) => (
            <div key={key} className={key === 'company_address' ? 'sm:col-span-2' : ''}>
              <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
              <input
                value={local[key] || ''}
                onChange={e => set(key, e.target.value)}
                placeholder={placeholder}
                className="input"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
