import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import JobPostingModeSelector from '@/components/JobPostingModeSelector';

export const metadata = {
  title: 'Create Job Posting',
  description: 'Post a new job opening with our easy job posting system',
};

export default async function JobCreatePage() {
  const session = await auth();

  if (!session) {
    redirect('/auth/login?redirect=/job/create');
  }

  return <JobPostingModeSelector />;
}
