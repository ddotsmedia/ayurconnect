import { RegionPage, type RegionParams } from '../_region'

export const metadata = {
  title: 'Ayurveda Hospitals & Clinics in Kerala by District',
  description: 'Find Ayurveda hospitals, clinics and Panchakarma centres in every Kerala district.',
  alternates: { canonical: '/hospitals/kerala' },
}

export default function KeralaHospitalsPage({ searchParams }: { searchParams: RegionParams }) {
  return <RegionPage region="kerala" searchParams={searchParams} />
}
