import { RegionPage, type RegionParams } from '../_region'

export const metadata = {
  title: 'Ayurveda Clinics in the UAE: Dubai, Abu Dhabi, Sharjah',
  description: 'Find Ayurveda clinics and wellness centres in Dubai, Abu Dhabi, Sharjah and the other emirates.',
  alternates: { canonical: '/hospitals/uae' },
}

export default function UaeHospitalsPage({ searchParams }: { searchParams: RegionParams }) {
  return <RegionPage region="uae" searchParams={searchParams} />
}
