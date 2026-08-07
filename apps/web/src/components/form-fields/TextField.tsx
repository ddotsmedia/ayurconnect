// Reusable single-line text input wired to react-hook-form via forwardRef.
// Error state colours the border + shows the message under the input.
// Mobile: min-h-[44px] on the input so touch target meets WCAG.

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label:  string
  error?: string
  hint?:  string
  icon?:  ReactNode
}

export const TextField = forwardRef<HTMLInputElement, Props>(function TextField(
  { label, error, hint, icon, className, id, ...rest }, ref,
) {
  const inputId = id ?? `tf-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <label htmlFor={inputId} className="block">
      <span className="text-xs font-medium text-gray-700 mb-1.5 flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <input
        {...rest}
        id={inputId}
        ref={ref}
        className={`w-full min-h-[44px] border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 ${
          error ? 'border-red-400 focus:ring-red-500' : 'border-gray-200 focus:ring-green-700'
        } ${className ?? ''}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
      />
      {error   && <p id={`${inputId}-err`}  className="text-[11px] text-red-600 mt-1">{error}</p>}
      {!error && hint && <p id={`${inputId}-hint`} className="text-[11px] text-gray-500 mt-1">{hint}</p>}
    </label>
  )
})
