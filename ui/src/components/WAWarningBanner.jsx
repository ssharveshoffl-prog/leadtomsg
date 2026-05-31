import { AlertTriangle, X } from 'lucide-react'
import { useState } from 'react'

export default function WAWarningBanner({ dismissed = false, onDismiss }) {
  if (dismissed) return null
  return (
    <div className="relative flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm">
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold">WhatsApp Bulk Send Warning</p>
        <p className="mt-0.5 leading-snug text-amber-800">
          Do <strong>not</strong> send to more than <strong>5 people at once</strong>.
          WhatsApp actively monitors for bulk messaging — your number may be
          <strong> temporarily or permanently banned</strong> if flagged.
          Send in small batches with time between sessions.
        </p>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="flex-shrink-0 rounded p-0.5 hover:bg-amber-200 transition-colors">
          <X className="h-4 w-4 text-amber-600" />
        </button>
      )}
    </div>
  )
}
