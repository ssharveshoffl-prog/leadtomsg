import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import LeadManagement from './pages/LeadManagement'
import LeadDetail from './pages/LeadDetail'
import CSVUpload from './pages/CSVUpload'
import ManualEntry from './pages/ManualEntry'
import ProductCatalogue from './pages/ProductCatalogue'
import PricingConfig from './pages/PricingConfig'
import Settings from './pages/Settings'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/leads" element={<LeadManagement />} />
        <Route path="/leads/:id" element={<LeadDetail />} />
        <Route path="/upload" element={<CSVUpload />} />
        <Route path="/manual" element={<ManualEntry />} />
        <Route path="/products" element={<ProductCatalogue />} />
        <Route path="/pricing" element={<PricingConfig />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
