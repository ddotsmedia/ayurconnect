// Reusable native <select> wired to react-hook-form via forwardRef.
// Native <select> chosen over a JS dropdown so mobile keyboards + a11y
// come for free. min-h ensures the touch target hits WCAG.

import { forwardRef, type SelectHTMLAttributes, type ReactNode } from 'react'

export type SelectOption = { value: string; label: string; disabled?: boolean }

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  label:   string
  options: SelectOption[]
  error?:  string
  hint?:   string
  icon?:   ReactNode
  placeholder?: string   // renders a disabled first option if set
}

export const SelectField = forwardRef<HTMLSelectElement, Props>(function SelectField(
  { label, options, error, hint, icon, placeholder, className, id, ...rest }, ref,
) {
  const inputId = id ?? `sf-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <label htmlFor={inputId} className="block">
      <span className="text-xs font-medium text-gray-700 mb-1.5 flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <select
        {...rest}
        id={inputId}
        ref={ref}
        className={`w-full min-h-[44px] border rounded-md px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 ${
          error ? 'border-red-400 focus:ring-red-500' : 'border-gray-200 focus:ring-green-700'
        } ${className ?? ''}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
        ))}
      </select>
      {error   && <p id={`${inputId}-err`}  className="text-[11px] text-red-600 mt-1">{error}</p>}
      {!error && hint && <p id={`${inputId}-hint`} className="text-[11px] text-gray-500 mt-1">{hint}</p>}
    </label>
  )
})
