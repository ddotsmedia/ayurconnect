// Reusable checkbox wired to react-hook-form via forwardRef.
// Larger click target (44px min) achieved by wrapping label + checkbox in a
// full-width flex row; the label is clickable to toggle.

import { forwardRef, type InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label:  string
  error?: string
  hint?:  string
}

export const CheckboxField = forwardRef<HTMLInputElement, Props>(function CheckboxField(
  { label, error, hint, className, id, ...rest }, ref,
) {
  const inputId = id ?? `cb-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <div>
      <label htmlFor={inputId} className={`flex items-start gap-2.5 min-h-[44px] py-2 cursor-pointer select-none ${className ?? ''}`}>
        <input
          {...rest}
          id={inputId}
          ref={ref}
          type="checkbox"
          className="mt-0.5 w-4 h-4 accent-kerala-600"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
        />
        <span className="text-sm text-gray-800">{label}</span>
      </label>
      {error   && <p id={`${inputId}-err`}  className="text-[11px] text-red-600 mt-0 ml-6">{error}</p>}
      {!error && hint && <p id={`${inputId}-hint`} className="text-[11px] text-gray-500 mt-0 ml-6">{hint}</p>}
    </div>
  )
})
