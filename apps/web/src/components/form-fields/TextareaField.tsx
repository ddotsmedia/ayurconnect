// Reusable multi-line textarea wired to react-hook-form via forwardRef.
// Same error/hint semantics as TextField; min-height sized so on mobile
// the touch target and initial visible area meet 3 lines of copy.

import { forwardRef, type TextareaHTMLAttributes, type ReactNode } from 'react'

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label:  string
  error?: string
  hint?:  string
  icon?:  ReactNode
  showCount?: boolean   // renders "n / max" caption if maxLength is set
}

export const TextareaField = forwardRef<HTMLTextAreaElement, Props>(function TextareaField(
  { label, error, hint, icon, showCount, className, id, maxLength, value, ...rest }, ref,
) {
  const inputId = id ?? `ta-${label.replace(/\W+/g, '-').toLowerCase()}`
  const currentLen = typeof value === 'string' ? value.length : 0
  return (
    <label htmlFor={inputId} className="block">
      <span className="text-xs font-medium text-gray-700 mb-1.5 flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <textarea
        {...rest}
        id={inputId}
        ref={ref}
        value={value}
        maxLength={maxLength}
        className={`w-full min-h-[88px] border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 resize-y ${
          error ? 'border-red-400 focus:ring-red-500' : 'border-gray-200 focus:ring-green-700'
        } ${className ?? ''}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
      />
      <div className="flex justify-between items-start mt-1 text-[11px]">
        <span className={error ? 'text-red-600' : 'text-gray-500'}>
          {error ?? hint ?? ''}
        </span>
        {showCount && maxLength && (
          <span className="text-gray-400 ml-2 flex-shrink-0">{currentLen}/{maxLength}</span>
        )}
      </div>
    </label>
  )
})
