import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { leadsApi, whatsappApi, quotationsApi } from '../services/api'
import StatusBadge from '../components/StatusBadge'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import {
  ArrowLeft, RefreshCw, Send, Download, FileText, User,
  Phone, Mail, Tag, Package, Receipt, MessageSquare, Bell,
} from 'lucide-react'

function Section({ title, icon: Icon, children }) {
  return (
    <div className="card">
      <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3">
        <Icon className="h-4 w-4 text-blue-600" />
        <h3 className="font-semibold text-gray-800">{title}</h3>
      </div>
      {children}
    </div>
  )
}

export default function LeadDetail() {
  const { id } = useParams()
  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [followingUp, setFollowingUp] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [preview, setPreview] = useState(null)
  const [activeTab, setActiveTab] = useState('initial')

  const fetchLead = () => {
    setLoading(true)
    leadsApi.get(id).then((r) => setLead(r.data)).finally(() => setLoading(false))
  }

  const fetchPreview = () => {
    whatsappApi.preview(id).then((r) => setPreview(r.data)).catch(() => {})
  }

  useEffect(() => { fetchLead() }, [id])
  useEffect(() => { if (id) fetchPreview() }, [id])

  const handleRetry = async () => {
    setRetrying(true)
    try {
      await leadsApi.retry(id)
      toast.success('Retry started — refreshing in 3s...')
      setTimeout(() => { fetchLead(); fetchPreview() }, 3000)
    } finally {
      setRetrying(false)
    }
  }

  const handleSend = async () => {
    setSending(true)
    try {
      const r = await whatsappApi.sendToLead(id)
      if (r.data.status === 'sent') toast.success('WhatsApp message sent!')
      else toast.error(`Send failed: ${r.data.error}`)
      fetchLead()
    } finally {
      setSending(false)
    }
  }

  const handleFollowup = async () => {
    setFollowingUp(true)
    try {
      const r = await whatsappApi.sendFollowup(id)
      if (r.data.status === 'sent') toast.success('Follow-up message sent!')
      else toast.error(`Follow-up failed: ${r.data.error}`)
      fetchLead()
    } finally {
      setFollowingUp(false)
    }
  }

  const handleRegeneratePdf = async () => {
    await quotationsApi.regenerate(id)
    toast.success('PDF regenerated')
    fetchLead()
  }

  if (loading) return <LoadingSpinner />
  if (!lead) return <div className="py-16 text-center text-gray-400">Lead not found</div>

  const q = lead.quotation
  const msg = lead.last_message

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Link to="/leads" className="rounded-lg p-2 hover:bg-gray-100">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-gray-900">{lead.name}</h1>
            <p className="text-sm text-gray-500">Lead #{lead.id}</p>
            <div className="mt-2 lg:hidden">
              <StatusBadge status={lead.status} />
            </div>
          </div>
          <div className="hidden lg:block">
            <StatusBadge status={lead.status} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex">
          {lead.status !== 'sent' && (
            <button onClick={handleRetry} disabled={retrying} className="btn-secondary gap-1.5 text-sm">
              <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
              {retrying ? 'Retrying...' : 'Retry'}
            </button>
          )}
          {q && lead.status === 'sent' && (
            <button onClick={handleFollowup} disabled={followingUp} className="btn-secondary gap-1.5 text-sm border-amber-300 text-amber-700 hover:bg-amber-50">
              <Bell className="h-4 w-4" />
              {followingUp ? 'Sending...' : 'Send Follow-up'}
            </button>
          )}
          {q && (
            <button onClick={handleSend} disabled={sending} className="btn-primary gap-1.5 text-sm">
              <Send className="h-4 w-4" />
              {sending ? 'Sending...' : 'Send WhatsApp'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title="Customer Information" icon={User}>
          <dl className="space-y-3">
            {[
              { icon: User, label: 'Name', value: lead.name },
              { icon: Phone, label: 'Phone', value: lead.phone },
              { icon: Mail, label: 'Email', value: lead.email || '-' },
              { icon: Tag, label: 'Category', value: lead.product_category },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-4 w-4 text-gray-400" />
                <div>
                  <dt className="text-xs text-gray-400">{label}</dt>
                  <dd className="break-words text-sm font-medium text-gray-800">{value}</dd>
                </div>
              </div>
            ))}
            {lead.notes && (
              <div>
                <dt className="mb-1 text-xs text-gray-400">Notes</dt>
                <dd className="text-sm text-gray-600">{lead.notes}</dd>
              </div>
            )}
          </dl>
        </Section>

        <Section title="Matched Products" icon={Package}>
          {q?.items?.length ? (
            <ul className="space-y-3">
              {q.items.map((item, i) => (
                <li key={i} className="flex flex-col gap-3 rounded-lg bg-gray-50 p-3 sm:flex-row sm:items-start">
                  <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-800">{item.name}</p>
                    {item.description && (
                      <p className="break-words text-xs text-gray-500">{item.description}</p>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-gray-700 sm:text-right">
                    {q.currency} {Number(item.unit_price).toLocaleString()}
                    <div className="text-xs font-normal text-gray-400">{item.unit}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">No products matched yet.</p>
          )}
        </Section>

        <Section title="Quotation Summary" icon={Receipt}>
          {q ? (
            <div className="space-y-3">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-gray-500">Quotation #</span>
                <span className="break-all font-mono font-medium text-right">{q.quotation_number}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span>{q.currency} {Number(q.subtotal).toLocaleString()}</span>
              </div>
              {q.discount_percent > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Discount ({q.discount_percent}%)</span>
                  <span>-{q.currency} {Number(q.discount_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">GST ({q.gst_percent}%)</span>
                <span>{q.currency} {Number(q.gst_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold">
                <span>Total</span>
                <span className="text-blue-700">{q.currency} {Number(q.total).toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
                {q.pdf_url && (
                  <a
                    href={q.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary flex-1 gap-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </a>
                )}
                <button onClick={handleRegeneratePdf} className="btn-secondary flex-1 gap-1.5 text-xs">
                  <FileText className="h-3.5 w-3.5" />
                  Regenerate
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-400">No quotation generated yet.</p>
          )}
        </Section>

        <Section title="WhatsApp Message Preview" icon={MessageSquare}>
          {/* Tab switcher */}
          <div className="mb-3 flex gap-2 border-b border-gray-100 pb-3">
            {['initial', 'followup'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  activeTab === tab ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {tab === 'initial' ? '1st Message' : 'Follow-up'}
              </button>
            ))}
          </div>
          <div className="whitespace-pre-wrap break-words rounded-lg border border-green-100 bg-green-50 p-4 font-mono text-xs leading-relaxed text-gray-700">
            {preview
              ? (activeTab === 'initial' ? preview.initial_message : preview.followup_message)
              : (q ? 'Loading preview...' : 'Quotation not yet generated.')}
          </div>
          {msg && (
            <div className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Last Delivery Status</span>
                <StatusBadge status={msg.status} />
              </div>
              {msg.wa_message_id && (
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-gray-500">WA Message ID</span>
                  <span className="break-all font-mono text-xs">{msg.wa_message_id}</span>
                </div>
              )}
              {msg.retry_count > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Retries</span>
                  <span>{msg.retry_count}</span>
                </div>
              )}
              {msg.sent_at && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Sent At</span>
                  <span className="text-xs">{new Date(msg.sent_at).toLocaleString()}</span>
                </div>
              )}
              {msg.error_message && (
                <div className="mt-2 rounded bg-red-50 p-2 text-xs text-red-600">{msg.error_message}</div>
              )}
            </div>
          )}
        </Section>
      </div>
    </div>
  )
}
