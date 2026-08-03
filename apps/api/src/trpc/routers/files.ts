// tRPC router for file processing — OCR (PDF), spreadsheet + doc parsing,
// QR generation, CSV parsing. All heavy binary payloads travel as Uint8Array
// through superjson so we get typed round-trips without base64 boilerplate
// in the store code.
//
// File size limits enforced server-side (client-side check in FileUploader
// is a UX shortcut, not the security boundary). Any request exceeding
// the limit throws a TRPCError with a human-readable message.
//
// OCR.Space integration uses OCRSPACE_API_KEY from the environment. Do
// NOT hardcode the key — leaked prompt text is bad enough; committed
// source is worse. If the env var is missing, uploadPdf returns an
// error before hitting the API.

import { z } from 'zod'
import { TRPCError } from '@trpc/server'
import axios from 'axios'
import ExcelJS from 'exceljs'
import mammoth from 'mammoth'
import QRCode from 'qrcode'
import Papa from 'papaparse'
import { Buffer } from 'node:buffer'
import { router, adminProcedure } from '../trpc.js'

// ─── File size limits ────────────────────────────────────────────────
const MB = 1024 * 1024
const LIMITS = {
  pdf:   5  * MB,   // OCR.Space free-tier hard limit
  excel: 10 * MB,
  word:  10 * MB,
  csv:   5  * MB,
} as const

function assertSize(byteLength: number, max: number, kind: string): void {
  if (byteLength > max) {
    throw new TRPCError({
      code: 'PAYLOAD_TOO_LARGE',
      message: `${kind} file too large. Max ${Math.floor(max / MB)}MB, got ${(byteLength / MB).toFixed(2)}MB.`,
    })
  }
}

// ─── PDF via OCR.Space ───────────────────────────────────────────────
async function ocrSpaceExtract(buffer: Buffer, filename: string): Promise<{ text: string; confidence: number | null }> {
  const apiKey = process.env.OCRSPACE_API_KEY
  if (!apiKey) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'OCR.Space API key not configured (OCRSPACE_API_KEY missing on the API server).',
    })
  }
  const form = new FormData()
  form.append('file', new Blob([new Uint8Array(buffer)], { type: 'application/pdf' }), filename)
  form.append('apikey', apiKey)
  form.append('language', 'eng')
  form.append('isOverlayRequired', 'false')
  form.append('OCREngine', '2')   // engine 2 handles complex layouts better

  const res = await axios.post('https://api.ocr.space/parse/image', form, {
    timeout: 60_000,
    maxBodyLength: 6 * MB,
    validateStatus: (s) => s < 500,   // 4xx surfaced as data, not throw
  }).catch((err: unknown) => {
    throw new TRPCError({
      code: 'BAD_GATEWAY',
      message: `OCR.Space request failed: ${err instanceof Error ? err.message : String(err)}`,
    })
  })

  const data = res.data as {
    IsErroredOnProcessing?: boolean
    ErrorMessage?: string | string[]
    ParsedResults?: Array<{ ParsedText?: string; TextOverlay?: { Lines?: Array<{ Words?: Array<{ WordText?: string }> }> } }>
  }

  if (data.IsErroredOnProcessing) {
    const msg = Array.isArray(data.ErrorMessage) ? data.ErrorMessage.join('; ') : String(data.ErrorMessage ?? 'unknown OCR error')
    throw new TRPCError({ code: 'UNPROCESSABLE_CONTENT', message: `OCR failed: ${msg}` })
  }

  const parsed = data.ParsedResults ?? []
  const text = parsed.map((r) => r.ParsedText ?? '').join('\n\n').trim()
  // OCR.Space doesn't return a headline confidence score in the free tier;
  // it exposes per-word confidence only via overlay. Kept null here rather
  // than fabricating an average — callers can compute one if they need to.
  return { text, confidence: null }
}

// ─── ROUTER ──────────────────────────────────────────────────────────
export const filesRouter = router({

  // PDF → OCR text
  uploadPdf: adminProcedure
    .input(z.object({
      filename: z.string().min(1).max(300),
      bytes:    z.instanceof(Uint8Array),
    }))
    .mutation(async ({ input }) => {
      assertSize(input.bytes.byteLength, LIMITS.pdf, 'PDF')
      const { text, confidence } = await ocrSpaceExtract(Buffer.from(input.bytes), input.filename)
      return { filename: input.filename, text, confidence, characterCount: text.length }
    }),

  // Excel → sheets + data
  uploadExcel: adminProcedure
    .input(z.object({
      filename: z.string().min(1).max(300),
      bytes:    z.instanceof(Uint8Array),
    }))
    .mutation(async ({ input }) => {
      assertSize(input.bytes.byteLength, LIMITS.excel, 'Excel')
      const wb = new ExcelJS.Workbook()
      try {
        // exceljs' @types are behind the Node @types; a plain cast is
        // safer than upgrading exceljs (which would risk breaking the
        // sheet iteration API).
        await wb.xlsx.load(Buffer.from(input.bytes) as never)
      } catch (err) {
        throw new TRPCError({
          code: 'UNPROCESSABLE_CONTENT',
          message: `Could not parse Excel file: ${err instanceof Error ? err.message : String(err)}`,
        })
      }
      const sheets: string[] = []
      const data: Record<string, Array<Array<string | number | null>>> = {}
      wb.eachSheet((sheet) => {
        sheets.push(sheet.name)
        const rows: Array<Array<string | number | null>> = []
        sheet.eachRow({ includeEmpty: false }, (row) => {
          const cells: Array<string | number | null> = []
          row.eachCell({ includeEmpty: true }, (cell) => {
            const v = cell.value
            cells.push(
              v == null ? null
              : typeof v === 'string' || typeof v === 'number' ? v
              : typeof v === 'object' && 'text' in v ? String((v as { text: unknown }).text)
              : String(v),
            )
          })
          rows.push(cells)
        })
        data[sheet.name] = rows
      })
      return { filename: input.filename, sheets, data, sheetCount: sheets.length }
    }),

  // Word → paragraph text
  uploadWord: adminProcedure
    .input(z.object({
      filename: z.string().min(1).max(300),
      bytes:    z.instanceof(Uint8Array),
    }))
    .mutation(async ({ input }) => {
      assertSize(input.bytes.byteLength, LIMITS.word, 'Word')
      try {
        const result = await mammoth.extractRawText({ buffer: Buffer.from(input.bytes) })
        return {
          filename:  input.filename,
          text:      result.value,
          extracted: true,
          warnings:  result.messages.map((m) => m.message),
        }
      } catch (err) {
        throw new TRPCError({
          code: 'UNPROCESSABLE_CONTENT',
          message: `Could not extract Word document: ${err instanceof Error ? err.message : String(err)}`,
        })
      }
    }),

  // Text → QR code as data URL
  generateQR: adminProcedure
    .input(z.object({
      text: z.string().min(1).max(100, 'QR input capped at 100 characters'),
    }))
    .mutation(async ({ input }) => {
      try {
        const qrCode = await QRCode.toDataURL(input.text, {
          errorCorrectionLevel: 'M',
          margin: 1,
          scale: 8,
        })
        return { qrCode, text: input.text, generated: true }
      } catch (err) {
        throw new TRPCError({
          code: 'UNPROCESSABLE_CONTENT',
          message: `QR generation failed: ${err instanceof Error ? err.message : String(err)}`,
        })
      }
    }),

  // CSV → rows + columns
  uploadCsv: adminProcedure
    .input(z.object({
      filename: z.string().min(1).max(300),
      bytes:    z.instanceof(Uint8Array),
    }))
    .mutation(async ({ input }) => {
      assertSize(input.bytes.byteLength, LIMITS.csv, 'CSV')
      const text = Buffer.from(input.bytes).toString('utf8')
      const parsed = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: true,
      })
      if (parsed.errors.length > 0) {
        // Non-fatal errors possible (e.g. row parse warnings); surface
        // them but still return the rows we did parse.
        return {
          filename: input.filename,
          rows:     parsed.data,
          columns:  parsed.meta.fields ?? [],
          warnings: parsed.errors.slice(0, 20).map((e) => `${e.type}[${e.row}]: ${e.message}`),
        }
      }
      return {
        filename: input.filename,
        rows:     parsed.data,
        columns:  parsed.meta.fields ?? [],
        warnings: [] as string[],
      }
    }),
})
