import { useState, useEffect } from 'react'
import { productsApi } from '../services/api'
import StatusBadge from '../components/StatusBadge'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import { Plus, Edit2, Trash2, RefreshCw, Search, X } from 'lucide-react'

const EMPTY = {
  name: '', category: '', description: '', price: '', unit: 'piece',
  specifications: '', is_active: true,
}

function ProductModal({ product, onClose, onSave }) {
  const [form, setForm] = useState(
    product
      ? { ...product, specifications: JSON.stringify(product.specifications || {}, null, 2), price: String(product.price) }
      : { ...EMPTY }
  )
  const [saving, setSaving] = useState(false)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSave = async () => {
    if (!form.name || !form.category) {
      toast.error('Name and category are required')
      return
    }
    setSaving(true)
    try {
      let specs = {}
      try { specs = JSON.parse(form.specifications || '{}') } catch { specs = {} }
      const payload = {
        name: form.name,
        category: form.category,
        description: form.description,
        specifications: specs,
        price: parseFloat(form.price) || 0,
        unit: form.unit,
        is_active: form.is_active,
      }
      await onSave(payload)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-semibold text-gray-800">{product ? 'Edit Product' : 'New Product'}</h2>
          <button onClick={onClose}><X className="h-5 w-5 text-gray-400" /></button>
        </div>
        <div className="space-y-4 p-5">
          {[
            { label: 'Product Name *', key: 'name', type: 'text', placeholder: 'DURAL C2 Tile Adhesive' },
            { label: 'Category *', key: 'category', type: 'text', placeholder: 'Tile Adhesive' },
            { label: 'Unit', key: 'unit', type: 'text', placeholder: 'piece / sqm / bag' },
          ].map(({ label, key, type, placeholder }) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
              <input type={type} value={form[key]} onChange={(e) => set(key, e.target.value)} className="input" placeholder={placeholder} />
            </div>
          ))}

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Price (Rs)</label>
            <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} className="input" placeholder="380.00" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Description</label>
            <textarea value={form.description} onChange={(e) => set('description', e.target.value)} className="input resize-none" rows={3} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Specifications (JSON)</label>
            <textarea value={form.specifications} onChange={(e) => set('specifications', e.target.value)} className="input resize-none font-mono text-xs" rows={4} />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} className="h-4 w-4" />
            Active (visible in matching)
          </label>
        </div>
        <div className="flex gap-2 border-t p-5">
          <button onClick={onClose} className="btn-secondary flex-1">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
            {saving ? 'Saving...' : 'Save Product'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ProductCatalogue() {
  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [seeding, setSeeding] = useState(false)

  const fetchProducts = () => {
    setLoading(true)
    productsApi.list({ limit: 500 })
      .then((r) => { setProducts(r.data.products); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchProducts() }, [])

  const handleSeed = async (force = false) => {
    setSeeding(true)
    try {
      const r = force ? await productsApi.forceSeed() : await productsApi.seed()
      toast.success(r.data.message)
      fetchProducts()
    } finally {
      setSeeding(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this product?')) return
    await productsApi.delete(id)
    toast.success('Product deleted')
    fetchProducts()
  }

  const handleSave = async (payload) => {
    if (modal && modal.id) {
      await productsApi.update(modal.id, payload)
      toast.success('Product updated')
    } else {
      await productsApi.create(payload)
      toast.success('Product created')
    }
    fetchProducts()
  }

  const filtered = search
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase())
      )
    : products

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Product Catalogue</h1>
          <p className="mt-1 text-sm text-gray-500">{total} products</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <button onClick={() => handleSeed(false)} disabled={seeding} className="btn-secondary text-sm">
            <RefreshCw className={`mr-1.5 inline h-4 w-4 ${seeding ? 'animate-spin' : ''}`} />
            Seed
          </button>
          <button onClick={() => setModal('new')} className="btn-primary gap-1.5 text-sm">
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      <div className="relative w-full max-w-xs">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input type="text" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9" />
      </div>

      <div className="overflow-hidden p-0 card">
        {loading ? <LoadingSpinner /> : filtered.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <p>No products yet.</p>
            <button onClick={() => handleSeed(false)} className="btn-primary mt-4 text-sm">Seed from catalog</button>
          </div>
        ) : (
          <>
            <div className="divide-y divide-gray-100 md:hidden">
              {filtered.map((p) => (
                <div key={p.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-gray-900">{p.name}</div>
                      {p.description && <div className="mt-1 break-words text-xs text-gray-400">{p.description}</div>}
                    </div>
                    <StatusBadge status={p.is_active ? 'active' : 'inactive'} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{p.category}</span>
                    <span className="text-sm font-semibold text-gray-800">Rs {Number(p.price).toLocaleString()}</span>
                    <span className="text-xs text-gray-500">{p.unit}</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setModal(p)} className="btn-secondary px-3 py-2 text-xs">
                      <Edit2 className="mr-1 h-4 w-4" />
                      Edit
                    </button>
                    <button onClick={() => handleDelete(p.id)} className="btn-danger px-3 py-2 text-xs">
                      <Trash2 className="mr-1 h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    <th className="table-cell text-left font-semibold text-gray-600">Product</th>
                    <th className="table-cell text-left font-semibold text-gray-600">Category</th>
                    <th className="table-cell text-right font-semibold text-gray-600">Price</th>
                    <th className="table-cell text-center font-semibold text-gray-600">Unit</th>
                    <th className="table-cell text-center font-semibold text-gray-600">Status</th>
                    <th className="table-cell text-right font-semibold text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="table-cell">
                        <div className="font-medium text-gray-900">{p.name}</div>
                        {p.description && <div className="max-w-xs truncate text-xs text-gray-400">{p.description}</div>}
                      </td>
                      <td className="table-cell">
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{p.category}</span>
                      </td>
                      <td className="table-cell text-right font-semibold text-gray-800">Rs {Number(p.price).toLocaleString()}</td>
                      <td className="table-cell text-center text-gray-500">{p.unit}</td>
                      <td className="table-cell text-center">
                        <StatusBadge status={p.is_active ? 'active' : 'inactive'} />
                      </td>
                      <td className="table-cell text-right">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setModal(p)} className="rounded p-1.5 text-blue-600 hover:bg-blue-50" title="Edit">
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleDelete(p.id)} className="rounded p-1.5 text-red-500 hover:bg-red-50" title="Delete">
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

      {modal && (
        <ProductModal product={modal === 'new' ? null : modal} onClose={() => setModal(null)} onSave={handleSave} />
      )}
    </div>
  )
}
