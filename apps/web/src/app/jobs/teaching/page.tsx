import type { Metadata } from 'next'
import { FilteredJobsList, FilterPageHeader, fetchFilteredJobs } from '../_filtered/FilteredJobsList'

// Teaching job landing — same 5-min cache as the other /jobs/<type> pages.
export const revalidate = 300


export const metadata: Metadata = {
  title: 'Ayurveda Teaching Jobs — Lecturer and Faculty Vacancies',
  description: 'Ayurveda teaching and faculty vacancies — lecturer, assistant professor and clinical teaching roles at Ayurveda colleges in Kerala, India and abroad. Apply free.',
  alternates: { canonical: '/jobs/teaching' },
  keywords: ['ayurveda teaching job', 'ayurveda lecturer vacancy', 'ayurveda college faculty job', 'BAMS teaching job'],
}

export default async function TeachingJobsPage() {
  const jobs = await fetchFilteredJobs('type=teaching')
  return (
    <>
      <FilterPageHeader eyebrow="Teaching" title="Ayurveda Teaching Jobs" subtitle="Lecturer, faculty and clinical teaching roles at Ayurveda colleges." icon="🎓" />
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <FilteredJobsList
          jobs={jobs}
          emptyHeadline="No teaching openings right now."
          emptyBody="Browse all jobs — many employers post without an explicit role tag."
          schemaBoardName="Ayurveda Teaching Jobs"
          breadcrumb={[
            { name: 'Home', url: 'https://ayurconnect.com' },
            { name: 'Jobs', url: 'https://ayurconnect.com/jobs' },
            { name: 'Teaching', url: 'https://ayurconnect.com/jobs/teaching' },
          ]}
        />
      </div>
    </>
  )
}
