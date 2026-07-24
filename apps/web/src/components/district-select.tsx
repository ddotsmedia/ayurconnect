'use client'
import { KERALA_DISTRICTS, UAE_CITIES } from '../lib/data/jobs'

type Props = {
  country: string
  state: string
  value: string
  onChange: (value: string) => void
  className?: string
}

export function DistrictSelect({ country, state, value, onChange, className = '' }: Props) {
  const isKerala = country === 'IN' && state.trim().toLowerCase() === 'kerala'
  const isUAE = country === 'AE'

  if (isKerala) {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} required className={`input ${className}`}>
        <option value="">Select district</option>
        {KERALA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
      </select>
    )
  }

  if (isUAE) {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} required className={`input ${className}`}>
        <option value="">Select city</option>
        {UAE_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    )
  }

  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required
      placeholder="e.g. Mumbai, Chennai, Riyadh"
      className={`input ${className}`}
    />
  )
}