'use client';

import { useState } from 'react';

const JOB_TEMPLATES = {
  doctor: {
    title: 'Ayurvedic Doctor',
    jobType: 'full-time',
    experienceLevel: 'mid',
    salaryMin: '5000',
    salaryMax: '12000',
    description: 'We are looking for an experienced Ayurvedic Doctor to join our healthcare team. The ideal candidate will have a strong background in Ayurvedic medicine and be passionate about holistic patient care. Responsibilities include patient consultations, treatment planning, and medication recommendations.',
  },
  therapist: {
    title: 'Ayurvedic Therapist',
    jobType: 'full-time',
    experienceLevel: 'mid',
    salaryMin: '3500',
    salaryMax: '8000',
    description: 'Join our wellness center as an Ayurvedic Therapist. You will provide therapeutic treatments including massages, herbal applications, and other traditional therapies. Experience in Panchakarma and other Ayurvedic treatments is preferred.',
  },
  nurse: {
    title: 'Healthcare Nurse',
    jobType: 'full-time',
    experienceLevel: 'mid',
    salaryMin: '4000',
    salaryMax: '9000',
    description: 'We are seeking compassionate and skilled nurses to provide excellent patient care. Responsibilities include patient monitoring, medication administration, and support for medical procedures. Strong communication and clinical skills required.',
  },
  receptionist: {
    title: 'Healthcare Receptionist',
    jobType: 'full-time',
    experienceLevel: 'fresher',
    salaryMin: '2500',
    salaryMax: '5500',
    description: 'Looking for a friendly and organized receptionist to manage our front desk operations. Duties include patient check-ins, appointment scheduling, and customer service. Excellent communication skills and attention to detail essential.',
  },
  manager: {
    title: 'Healthcare Manager',
    jobType: 'full-time',
    experienceLevel: 'senior',
    salaryMin: '8000',
    salaryMax: '18000',
    description: 'Seeking an experienced healthcare manager to oversee facility operations and staff management. You will be responsible for budgeting, compliance, quality assurance, and team leadership. Healthcare management experience required.',
  },
  consultant: {
    title: 'Ayurvedic Consultant',
    jobType: 'part-time',
    experienceLevel: 'senior',
    salaryMin: '4000',
    salaryMax: '10000',
    description: 'We invite experienced Ayurvedic consultants to provide expert advice and treatment recommendations. You will work with patients to develop personalized wellness plans based on Ayurvedic principles.',
  },
};

export default function TemplateJobPostForm({ onBack }: { onBack: () => void }) {
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    location: '',
    jobType: 'full-time',
    experienceLevel: 'mid',
    description: '',
    salaryMin: '',
    salaryMax: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSelectTemplate = (key: string) => {
    const template = JOB_TEMPLATES[key as keyof typeof JOB_TEMPLATES];
    setSelectedTemplate(key);
    setFormData({
      ...template,
      location: '',
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: formData.title,
          location: formData.location,
          jobType: formData.jobType,
          experienceLevel: formData.experienceLevel,
          description: formData.description,
          salaryMin: formData.salaryMin ? parseInt(formData.salaryMin) : null,
          salaryMax: formData.salaryMax ? parseInt(formData.salaryMax) : null,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to post job');
      }

      setSuccess(true);
      setTimeout(() => {
        window.location.href = '/jobs/dashboard';
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (!selectedTemplate) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <button
            onClick={onBack}
            className="mb-8 text-indigo-600 font-semibold hover:text-indigo-700 flex items-center gap-2"
          >
            ← Back to modes
          </button>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">📋 Job Templates</h1>
            <p className="text-gray-600">Choose a template to get started</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Object.entries(JOB_TEMPLATES).map(([key, template]) => (
              <button
                key={key}
                onClick={() => handleSelectTemplate(key)}
                className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-6 text-left border-2 border-transparent hover:border-indigo-600"
              >
                <h3 className="text-xl font-bold text-gray-900 mb-2">{template.title}</h3>
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">{template.description}</p>
                <div className="space-y-1 text-xs text-gray-500">
                  <p>Type: {template.jobType}</p>
                  <p>Level: {template.experienceLevel}</p>
                  <p>Salary: AED {template.salaryMin} - {template.salaryMax}</p>
                </div>
                <div className="mt-4 text-indigo-600 font-semibold">
                  Use this template →
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => setSelectedTemplate(null)}
          className="mb-8 text-indigo-600 font-semibold hover:text-indigo-700 flex items-center gap-2"
        >
          ← Back to templates
        </button>

        <div className="bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">📋 {formData.title}</h1>
          <p className="text-gray-600 mb-8">Customize the template as needed</p>

          {success && (
            <div className="mb-6 p-4 bg-green-100 border border-green-400 rounded text-green-700">
              ✓ Job posted successfully! Redirecting...
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-100 border border-red-400 rounded text-red-700">
              ✗ Error: {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Job Title
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Location *
              </label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleChange}
                required
                placeholder="e.g., Dubai, UAE"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Job Type
                </label>
                <select
                  name="jobType"
                  value={formData.jobType}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none"
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="temporary">Temporary</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Experience Level
                </label>
                <select
                  name="experienceLevel"
                  value={formData.experienceLevel}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none"
                >
                  <option value="fresher">Fresher</option>
                  <option value="mid">Mid-level</option>
                  <option value="senior">Senior</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Minimum Salary (AED)
                </label>
                <input
                  type="number"
                  name="salaryMin"
                  value={formData.salaryMin}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Maximum Salary (AED)
                </label>
                <input
                  type="number"
                  name="salaryMax"
                  value={formData.salaryMax}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Job Description
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={8}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 text-white font-semibold py-3 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 transition-colors"
            >
              {loading ? 'Posting...' : '✓ Post Job'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
