'use client'

// RHF + Zod-validated modal for the "decline verification" action on the
// admin verify queue. Wired directly to useVerifyStore.reject() so the
// caller only needs to pass the resource+id+name and an onClose callback.
//
// Extracted from apps/web/src/app/admin/verify/page.tsx as part of Phase 2
// form-validation work. The other 3 modal kinds (request-info, flag, note)
// still use the ad-hoc textarea in the parent — they can be migrated to
// their own components once each grows a distinct validation schema.

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X, Loader2, AlertTriangle } from 'lucide-react'
import { declineSchema, type DeclineInput } from '../../schemas/forms'
import { TextareaField } from '../form-fields'
import { useVerifyStore, type Resource } from '../../stores'

type Props = {
  resource: Resource
  id:       string
  name:     string
  onClose:  () => void
  onDone?:  () => void   // called after successful reject (e.g. re-fetch)
}

const REASON_MAX = 1000

export function DeclineModal({ resource, id, name, onClose, onDone }: Props) {
  const doReject = useVerifyStore((s) => s.reject)
  const storeErr = useVerifyStore((s) => s.error)

  const { register, handleSubmit, formState, watch } = useForm<DeclineInput>({
    resolver: zodResolver(declineSchema),
    mode: 'onBlur',
    defaultValues: { itemId: id, reason: '' },
  })

  const currentReason = watch('reason') ?? ''

  async function onSubmit(values: DeclineInput) {
    try {
      await doReject(resource, values.itemId, values.reason.trim())
      onDone?.()
      onClose()
    } catch {
      // store already set its own error; RHF errors surfaced inline
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decline-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-lg max-w-lg w-full p-6 shadow-cardXl"
      >
        <div className="flex items-start justify-between mb-3">
          <h2 id="decline-modal-title" className="font-serif text-xl text-ink">
            Decline {resource}
          </h2>
          <button type="button" onClick={onClose} className="p-1 hover:bg-gray-100 rounded" aria-label="Close">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3 truncate">For: {name}</p>

        <input type="hidden" {...register('itemId')} />
        <TextareaField
          label="Reason for declining (sent to the doctor/hospital owner)"
          hint="Minimum 10 characters — make it actionable so the owner can re-submit."
          error={formState.errors.reason?.message}
          rows={4}
          maxLength={REASON_MAX}
          showCount
          placeholder="e.g. CCIM number not found on the public register. Please update and re-submit."
          value={currentReason}
          {...register('reason')}
        />

        {storeErr && (
          <div className="mt-3 p-2 rounded bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            <span>{storeErr}</span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 mt-3 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            disabled={formState.isSubmitting}
            className="px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={formState.isSubmitting || !formState.isValid}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded disabled:opacity-50"
          >
            {formState.isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {formState.isSubmitting ? 'Declining…' : 'Decline + notify owner'}
          </button>
        </div>
      </form>
    </div>
  )
}
