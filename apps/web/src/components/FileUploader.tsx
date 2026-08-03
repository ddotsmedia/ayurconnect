'use client'

// Universal file uploader that talks to the tRPC files router. One
// component handles PDF / Excel / Word / CSV — the `type` prop selects
// which mutation to call and which client-side size + accept filter
// to apply.
//
// Client-side size check is a UX shortcut (immediate feedback, no
// wasted upload). Server-side check in apps/api/src/trpc/routers/files.ts
// is the actual security boundary.

import { useState, useRef } from 'react'
import { Upload, Loader2, AlertCircle, CheckCircle2, X } from 'lucide-react'
import { trpcVanilla } from '../trpc/client'

export type FileType = 'pdf' | 'excel' | 'word' | 'csv'

// Kept in sync with apps/api/src/trpc/routers/files.ts LIMITS.
const CLIENT_LIMITS_MB: Record<FileType, number> = { pdf: 5, excel: 10, word: 10, csv: 5 }
const ACCEPT: Record<FileType, string> = {
  pdf:   'application/pdf,.pdf',
  excel: '.xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  word:  '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  csv:   '.csv,text/csv,application/csv',
}
const LABEL: Record<FileType, string> = { pdf: 'PDF (OCR)', excel: 'Excel', word: 'Word (.docx)', csv: 'CSV' }

type Props = {
  type: FileType
  onUploadComplete?: (result: unknown) => void
}

export function FileUploader({ type, onUploadComplete }: Props) {
  const [file,    setFile]    = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [result,  setResult]  = useState<unknown>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const maxBytes = CLIENT_LIMITS_MB[type] * 1024 * 1024

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null); setResult(null)
    const picked = e.target.files?.[0]
    if (!picked) { setFile(null); return }
    if (picked.size > maxBytes) {
      setError(`${LABEL[type]} file too large. Max ${CLIENT_LIMITS_MB[type]}MB, got ${(picked.size / 1024 / 1024).toFixed(2)}MB.`)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    setFile(picked)
  }

  function clearFile() {
    setFile(null); setError(null); setResult(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function upload() {
    if (!file) return
    setLoading(true); setError(null); setResult(null)
    try {
      // Browsers have no `Buffer` — Uint8Array + superjson carries this
      // typed across the tRPC boundary. Server decodes to Buffer for the
      // parser libraries.
      const bytes = new Uint8Array(await file.arrayBuffer())
      const payload = { filename: file.name, bytes }
      let out: unknown
      switch (type) {
        case 'pdf':   out = await trpcVanilla.files.uploadPdf.mutate(payload); break
        case 'excel': out = await trpcVanilla.files.uploadExcel.mutate(payload); break
        case 'word':  out = await trpcVanilla.files.uploadWord.mutate(payload); break
        case 'csv':   out = await trpcVanilla.files.uploadCsv.mutate(payload); break
      }
      setResult(out)
      onUploadComplete?.(out)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-2xl space-y-3">
      <label htmlFor={`fu-${type}`} className="block">
        <span className="block text-xs font-medium text-gray-700 mb-1.5">
          Upload {LABEL[type]} (max {CLIENT_LIMITS_MB[type]}MB)
        </span>
        <input
          ref={inputRef}
          id={`fu-${type}`}
          type="file"
          accept={ACCEPT[type]}
          onChange={pickFile}
          disabled={loading}
          className="block w-full text-sm text-gray-700
                     file:mr-3 file:min-h-[44px] file:py-2 file:px-4 file:rounded-md file:border-0
                     file:text-sm file:font-semibold file:bg-kerala-100 file:text-kerala-800
                     file:cursor-pointer hover:file:bg-kerala-200
                     disabled:opacity-50 disabled:cursor-not-allowed"
        />
      </label>

      {file && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm">
          <div className="min-w-0 flex-1">
            <div className="font-medium text-gray-800 truncate">{file.name}</div>
            <div className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
          </div>
          <button
            type="button"
            onClick={clearFile}
            disabled={loading}
            aria-label="Clear selected file"
            className="p-1.5 min-h-[44px] min-w-[44px] text-gray-500 hover:bg-gray-100 rounded disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={upload}
        disabled={!file || loading}
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-kerala-700 hover:bg-kerala-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-md text-sm"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {loading ? 'Processing…' : `Upload ${LABEL[type]}`}
      </button>

      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-100 border border-red-200 rounded-md text-sm text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="min-w-0 break-words">{error}</div>
        </div>
      )}

      {result != null && !error && (
        <div className="p-3 bg-green-100 border border-green-200 rounded-md">
          <div className="flex items-center gap-1.5 text-sm text-green-800 font-semibold mb-2">
            <CheckCircle2 className="w-4 h-4" /> Extracted successfully
          </div>
          <pre className="text-[11px] text-gray-800 bg-white border border-green-100 rounded p-2 overflow-x-auto max-h-96">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
