import axios from 'axios'
import toast from 'react-hot-toast'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg =
      err.response?.data?.detail ||
      err.response?.data?.message ||
      err.message ||
      'An error occurred'
    toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    return Promise.reject(err)
  }
)

// --- Leads ---
export const leadsApi = {
  list: (params) => api.get('/leads', { params }),
  get: (id) => api.get(`/leads/${id}`),
  create: (data) => api.post('/leads', data),
  uploadCsv: (formData) =>
    api.post('/leads/upload-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  retry: (id) => api.post(`/leads/${id}/retry`),
  delete: (id) => api.delete(`/leads/${id}`),
}

// --- Products ---
export const productsApi = {
  list: (params) => api.get('/products', { params }),
  categories: () => api.get('/products/categories'),
  get: (id) => api.get(`/products/${id}`),
  create: (data) => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
  seed: () => api.post('/products/seed'),
  forceSeed: () => api.post('/products/seed/force'),
}

// --- Analytics ---
export const analyticsApi = {
  summary: () => api.get('/analytics/summary'),
  daily: (days) => api.get('/analytics/daily', { params: { days } }),
  byCategory: () => api.get('/analytics/by-category'),
  messageLogs: (params) => api.get('/analytics/message-logs', { params }),
}

// --- Settings ---
export const settingsApi = {
  getAll: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
  getPricing: () => api.get('/settings/pricing'),
  updatePricing: (params) => api.put('/settings/pricing', null, { params }),
}

// --- WhatsApp ---
export const whatsappApi = {
  sendToLead: (leadId) => api.post(`/whatsapp/send/${leadId}`),
  sendFollowup: (leadId) => api.post(`/whatsapp/followup/${leadId}`),
  retryLog: (logId) => api.post(`/whatsapp/retry/${logId}`),
  preview: (leadId) => api.get(`/whatsapp/preview/${leadId}`),
  status: () => api.get('/whatsapp/status'),
  qr: () => api.get('/whatsapp/qr'),
  disconnect: () => api.post('/whatsapp/disconnect'),
}

// --- Quotations ---
export const quotationsApi = {
  get: (id) => api.get(`/quotations/${id}`),
  regenerate: (leadId) => api.post(`/quotations/${leadId}/regenerate`),
}

export default api
