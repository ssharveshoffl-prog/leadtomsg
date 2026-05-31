import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { leadsApi } from '../services/api'
import toast from 'react-hot-toast'
import { Upload, FileText, CheckCircle, XCircle, Download } from 'lucide-react'

const SAMPLE_CSV = `name,phone,email,product_category,notes
Rajesh Kumar,+919876543210,rajesh@example.com,Tile Adhesive,High traffic area
Priya Sharma,+919123456789,priya@example.com,Waterproofing,Terrace project
Ahmed Khan,+919988776655,,Porcelain Tiles,Large format 800x800
Meena Patel,+917654321098,meena@example.com,Grout,Kitchen renovation
Suresh Verma,+918765432109,,Floor Screed,New construction
`

export default function CSVUpload() {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [uploading, setUploading] = useState(false)

  const onDrop = useCallback((accepted) => {
    if (accepted[0]) {
      setFile(accepted[0])
      setResult(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'], 'text/plain': ['.txt'] },
    maxFiles: 1,
  })

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const r = await leadsApi.uploadCsv(formData)
      setResult(r.data)
      if (r.data.created > 0) {
        toast.success(`${r.data.created} leads created and queued for processing`)
      }
    } finally {
      setUploading(false)
    }
  }

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sample_leads.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CSV Upload</h1>
          <p className="mt-1 text-sm text-gray-500">Import multiple leads from a CSV file</p>
        </div>
        <button onClick={downloadSample} className="btn-secondary gap-1.5 text-sm">
          <Download className="h-4 w-4" />
          Sample CSV
        </button>
      </div>

      <div className="border-blue-200 bg-blue-50 card">
        <h3 className="mb-2 text-sm font-semibold text-blue-800">Required CSV columns</h3>
        <div className="grid grid-cols-1 gap-1 text-xs text-blue-700 sm:grid-cols-2">
          {['name *', 'phone *', 'product_category *', 'email', 'notes'].map((col) => (
            <span key={col} className="font-mono">{col}</span>
          ))}
        </div>
        <p className="mt-2 text-xs text-blue-600">* required - Phone must be valid (Indian or E.164 format)</p>
      </div>

      <div
        {...getRootProps()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors sm:p-10 lg:p-12 ${
          isDragActive ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
        }`}
      >
        <input {...getInputProps()} />
        <Upload className={`mx-auto mb-3 h-10 w-10 ${isDragActive ? 'text-blue-500' : 'text-gray-300'}`} />
        {file ? (
          <div className="flex flex-col items-center justify-center gap-2 text-blue-700 sm:flex-row">
            <FileText className="h-5 w-5" />
            <span className="max-w-full break-all font-medium">{file.name}</span>
            <span className="text-sm text-gray-400">({(file.size / 1024).toFixed(1)} KB)</span>
          </div>
        ) : (
          <>
            <p className="font-medium text-gray-600">Drop your CSV file here</p>
            <p className="mt-1 text-sm text-gray-400">or click to browse</p>
          </>
        )}
      </div>

      <button onClick={handleUpload} disabled={!file || uploading} className="btn-primary w-full gap-2">
        {uploading ? (
          <>
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            Processing...
          </>
        ) : (
          <>
            <Upload className="h-4 w-4" />
            Upload & Process
          </>
        )}
      </button>

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 border-green-200 bg-green-50 card">
              <CheckCircle className="h-6 w-6 text-green-600" />
              <div>
                <p className="text-2xl font-bold text-green-700">{result.created}</p>
                <p className="text-sm text-green-600">Leads created</p>
              </div>
            </div>
            <div className="flex items-center gap-3 border-red-200 bg-red-50 card">
              <XCircle className="h-6 w-6 text-red-600" />
              <div>
                <p className="text-2xl font-bold text-red-700">{result.invalid_rows}</p>
                <p className="text-sm text-red-600">Invalid rows</p>
              </div>
            </div>
          </div>

          {result.errors?.length > 0 && (
            <div className="card">
              <h3 className="mb-3 text-sm font-semibold text-gray-700">Validation Errors</h3>
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {result.errors.map((err, i) => (
                  <div key={i} className="rounded border border-red-100 bg-red-50 p-2 text-xs">
                    <span className="font-semibold">Row {err.row}:</span>{' '}
                    {err.errors.join(', ')}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
