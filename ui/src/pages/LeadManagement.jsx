import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { leadsApi, whatsappApi } from '../services/api'
import StatusBadge from '../components/StatusBadge'
import LoadingSpinner from '../components/LoadingSpinner'
import WAWarningBanner from '../components/WAWarningBanner'
import toast from 'react-hot-toast'
import { AlertTriangle, RefreshCw, Trash2, Eye, Search, Plus, X, FileText, PenLine, Upload } from 'lucide-react'
import { useDropzone } from 'react-dropzone'

const STATUSES = ['all', 'pending', 'sent', 'failed']
const SAFE_BATCH = 5
const EMPTY_FORM = { name: '', phone: '', email: '', product_category: '', notes: '' }

// ── Inline Add-Lead Panel ────────────────────────────────────────────────────
function AddLeadPanel({ onClose, onSaved }) {
  const [mode, setMode] = useState('manual')
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [csvFile, setCsvFile] = useState(null)
  const [csvResult, setCsvResult] = useState(null)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleManualSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await leadsApi.create(form)
      toast.success('Lead added — processing started')
      onSaved()
      onClose()
    } catch {} finally { setSubmitting(false) }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.csv'] },
    multiple: false,
    onDrop: (files) => { if (files[0]) setCsvFile(files[0]) },
  })

  const handleCsvUpload = async () => {
    if (!csvFile) return toast.error('Select a CSV file first')
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('file', csvFile)
      const r = await leadsApi.uploadCsv(fd)
      setCsvResult(r.data)
      toast.success(`${r.data.created} lead(s) added`)
      onSaved()
    } catch {} finally { setSubmitting(false) }
  }

  return (
    <div className="card border-blue-200 bg-blue-50/40">
      {/* Panel header */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold text-gray-800">Add Lead</h2>
        <button onClick={onClose} className="rounded-lg p-1 hover:bg-gray-200">
          <X className="h-4 w-4 text-gray-500" />
        </button>
      </div>

      {/* Toggle */}
      <div className="mb-5 flex gap-1 self-start rounded-lg bg-gray-100 p-1">
        {[{ id: 'manual', label: 'Manual Entry', Icon: PenLine },
          { id: 'csv',    label: 'CSV Upload',   Icon: FileText }].map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => { setMode(id); setCsvFile(null); setCsvResult(null) }}
            className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-all ${
              mode === id ? 'bg-white shadow text-blue-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Manual Entry form */}
      {mode === 'manual' && (
        <form onSubmit={handleManualSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Name *</label>
            <input required value={form.name} onChange={e => set('name', e.target.value)}
              placeholder="e.g. Rajesh Kumar" className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Phone *</label>
            <input required value={form.phone} onChange={e => set('phone', e.target.value)}
              placeholder="+919876543210" className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Email</label>
            <input type="email" value={form.email} onChange={e => set('email', e.target.value)}
              placeholder="rajesh@example.com" className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Product Category *</label>
            <input required value={form.product_category} onChange={e => set('product_category', e.target.value)}
              placeholder="e.g. Tile Adhesive" className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-gray-700">Notes</label>
            <input value={form.notes} onChange={e => set('notes', e.target.value)}
              placeholder="Any special requirements..." className="input" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={submitting} className="btn-primary gap-2">
              {submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {submitting ? 'Saving...' : 'Save & Process'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      {/* CSV Upload */}
      {mode === 'csv' && (
        <div className="space-y-4">
          <div
            {...getRootProps()}
            className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragActive ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-blue-300 hover:bg-gray-50'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="h-8 w-8 text-gray-400" />
            {csvFile ? (
              <p className="font-medium text-blue-700">{csvFile.name}</p>
            ) : (
              <>
                <p className="text-sm font-medium text-gray-600">
                  {isDragActive ? 'Drop your CSV here' : 'Drag & drop a CSV, or click to browse'}
                </p>
                <p className="text-xs text-gray-400">Columns: name, phone, email, product_category, notes</p>
              </>
            )}
          </div>

          {csvFile && !csvResult && (
            <div className="flex gap-2">
              <button onClick={handleCsvUpload} disabled={submitting} className="btn-primary gap-2">
                {submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {submitting ? 'Uploading...' : 'Upload & Process'}
              </button>
              <button onClick={() => setCsvFile(null)} className="btn-secondary">Clear</button>
            </div>
          )}

          {csvResult && (
            <div className="space-y-2">
              <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-1">
                <p className="text-sm font-semibold text-green-800">Upload complete</p>
                <p className="text-sm text-green-700">✓ {csvResult.created} lead(s) created and processing started</p>
                {csvResult.invalid_rows > 0 && (
                  <p className="text-sm text-amber-700">⚠ {csvResult.invalid_rows} invalid row(s) skipped</p>
                )}
              </div>
              {csvResult.warning && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-500" />
                  <p>{csvResult.warning}</p>
                </div>
              )}
              <button onClick={onClose} className="btn-secondary text-xs">Close</button>
            </div>
          )}

          <p className="text-xs text-gray-500">
            Download <a href="/sample_leads.csv" className="text-blue-600 underline">sample_leads.csv</a> for the correct format.
          </p>
        </div>
      )}
    </div>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function LeadManagement() {
  const [leads, setLeads] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [showAdd, setShowAdd] = useState(false)
  const [warnDismissed, setWarnDismissed] = useState(() => sessionStorage.getItem('waDismissed') === '1')
  const [sendStats, setSendStats] = useState(null)
  const PAGE_SIZE = 20

  const fetchLeads = useCallback(() => {
    setLoading(true)
    leadsApi.list({ skip: page * PAGE_SIZE, limit: PAGE_SIZE, ...(filter !== 'all' && { status: filter }) })
      .then(r => { setLeads(r.data.leads); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }, [filter, page])

  useEffect(() => { fetchLeads() }, [fetchLeads])

  useEffect(() => {
    whatsappApi.status().then(r => setSendStats(r.data)).catch(() => {})
    const t = setInterval(() => whatsappApi.status().then(r => setSendStats(r.data)).catch(() => {}), 10_000)
    return () => clearInterval(t)
  }, [])

  const dismissWarn = () => { sessionStorage.setItem('waDismissed', '1'); setWarnDismissed(true) }

  const handleDelete = async (id) => {
    if (!confirm('Delete this lead and all its data?')) return
    await leadsApi.delete(id)
    toast.success('Lead deleted')
    fetchLeads()
  }

  const handleRetry = async (id) => {
    await leadsApi.retry(id)
    toast.success('Retry started')
    setTimeout(fetchLeads, 2000)
  }

  const filtered = search
    ? leads.filter(l =>
        l.name?.toLowerCase().includes(search.toLowerCase()) ||
        l.phone?.includes(search) ||
        l.product_category?.toLowerCase().includes(search.toLowerCase()))
    : leads

  return (
    <div className="space-y-5">

      {/* Safety warning banner */}
      <WAWarningBanner dismissed={warnDismissed} onDismiss={dismissWarn} />

      {/* Send-rate meter */}
      {sendStats && (
        <div className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
          sendStats.sentThisHour >= SAFE_BATCH
            ? 'border-red-200 bg-red-50 text-red-800'
            : 'border-gray-200 bg-white text-gray-600'
        }`}>
          <div className="flex items-center gap-2">
            <AlertTriangle className={`h-4 w-4 ${sendStats.sentThisHour >= SAFE_BATCH ? 'text-red-500' : 'text-gray-400'}`} />
            <span>
              Sent this hour: <strong>{sendStats.sentThisHour}</strong> / {sendStats.hourLimit}
            </span>
            {sendStats.sentThisHour >= SAFE_BATCH && (
              <span className="text-xs font-medium text-red-700">
                — slow down, your number may get flagged
              </span>
            )}
          </div>
          <div className="h-2 w-32 overflow-hidden rounded-full bg-gray-200">
            <div
              className={`h-2 rounded-full transition-all ${sendStats.sentThisHour >= SAFE_BATCH ? 'bg-red-500' : 'bg-green-500'}`}
              style={{ width: `${Math.min((sendStats.sentThisHour / sendStats.hourLimit) * 100, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
          <p className="mt-0.5 text-sm text-gray-500">{total} total lead{total !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => setShowAdd(v => !v)}
          className={`btn-primary gap-2 ${showAdd ? 'bg-gray-700 hover:bg-gray-800' : ''}`}
        >
          {showAdd ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showAdd ? 'Close' : 'Add Lead'}
        </button>
      </div>

      {/* Inline add panel */}
      {showAdd && (
        <AddLeadPanel onClose={() => setShowAdd(false)} onSaved={fetchLeads} />
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1">
          {STATUSES.map(s => (
            <button key={s} onClick={() => { setFilter(s); setPage(0) }}
              className={`rounded-md px-3 py-1 text-sm font-medium capitalize transition-colors ${
                filter === s ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Search..." value={search}
            onChange={e => setSearch(e.target.value)} className="input py-1.5 pl-9 text-sm" />
        </div>
        <button onClick={fetchLeads} className="btn-secondary px-3 py-1.5">
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {/* Leads table / cards */}
      <div className="overflow-hidden p-0 card">
        {loading ? <LoadingSpinner /> : filtered.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            {total === 0 ? 'No leads yet — click "Add Lead" to get started' : 'No leads match your search'}
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-gray-100 md:hidden">
              {filtered.map(lead => (
                <div key={lead.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">{lead.name}</p>
                      <p className="font-mono text-sm text-gray-500">{lead.phone}</p>
                    </div>
                    <StatusBadge status={lead.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{lead.product_category}</span>
                    <span className="text-xs text-gray-400">{lead.created_at ? new Date(lead.created_at).toLocaleDateString() : ''}</span>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/leads/${lead.id}`} className="btn-secondary px-3 py-1.5 text-xs gap-1">
                      <Eye className="h-3.5 w-3.5" /> View
                    </Link>
                    {lead.status === 'failed' && (
                      <button onClick={() => handleRetry(lead.id)} className="btn-secondary px-3 py-1.5 text-xs text-green-700 gap-1">
                        <RefreshCw className="h-3.5 w-3.5" /> Retry
                      </button>
                    )}
                    <button onClick={() => handleDelete(lead.id)} className="rounded-lg px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 gap-1 flex items-center border border-red-200">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    {['Name', 'Phone', 'Category', 'Status', 'Created', ''].map(h => (
                      <th key={h} className="table-cell text-left font-semibold text-gray-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map(lead => (
                    <tr key={lead.id} className="transition-colors hover:bg-gray-50">
                      <td className="table-cell font-medium text-gray-900">{lead.name}</td>
                      <td className="table-cell font-mono text-gray-600">{lead.phone}</td>
                      <td className="table-cell">
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{lead.product_category}</span>
                      </td>
                      <td className="table-cell"><StatusBadge status={lead.status} /></td>
                      <td className="table-cell text-gray-500">
                        {lead.created_at ? new Date(lead.created_at).toLocaleDateString() : '-'}
                      </td>
                      <td className="table-cell text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/leads/${lead.id}`} className="rounded p-1.5 text-blue-600 hover:bg-blue-50" title="View">
                            <Eye className="h-4 w-4" />
                          </Link>
                          {lead.status === 'failed' && (
                            <button onClick={() => handleRetry(lead.id)} className="rounded p-1.5 text-green-600 hover:bg-green-50" title="Retry">
                              <RefreshCw className="h-4 w-4" />
                            </button>
                          )}
                          <button onClick={() => handleDelete(lead.id)} className="rounded p-1.5 text-red-500 hover:bg-red-50" title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500">
          <span>Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}</span>
          <div className="flex gap-2">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
              className="btn-secondary py-1 text-xs disabled:opacity-40">Previous</button>
            <button disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)}
              className="btn-secondary py-1 text-xs disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  )
}
