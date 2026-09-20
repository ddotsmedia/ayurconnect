'use client';

import { useState } from 'react';
import { Zap, Target, FileText } from 'lucide-react';
import QuickJobPostForm from './QuickJobPostForm';
import SmartJobPostForm from './SmartJobPostForm';
import TemplateJobPostForm from './TemplateJobPostForm';

export default function JobPostingModeSelector() {
  const [selectedMode, setSelectedMode] = useState<'selector' | 'quick' | 'smart' | 'template'>('selector');

  if (selectedMode === 'quick') {
    return <QuickJobPostForm onBack={() => setSelectedMode('selector')} />;
  }

  if (selectedMode === 'smart') {
    return <SmartJobPostForm onBack={() => setSelectedMode('selector')} />;
  }

  if (selectedMode === 'template') {
    return <TemplateJobPostForm onBack={() => setSelectedMode('selector')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Choose Your Job Posting Style
          </h1>
          <p className="text-xl text-gray-600">
            Pick the method that works best for you
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <button
            onClick={() => setSelectedMode('quick')}
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-8 text-left border-2 border-transparent hover:border-indigo-600 group"
          >
            <div className="flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-lg mb-6 group-hover:bg-indigo-600">
              <Zap className="w-6 h-6 text-indigo-600 group-hover:text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">⚡ Quick Post</h2>
            <p className="text-gray-600 mb-4">
              Post a job in just 30 seconds with minimal information
            </p>
            <div className="space-y-2 text-sm text-gray-500">
              <p>✓ Title only</p>
              <p>✓ Location only</p>
              <p>✓ Job type only</p>
              <p>✓ Auto-generated description</p>
            </div>
            <div className="mt-6 text-indigo-600 font-semibold">
              Start posting →
            </div>
          </button>

          <button
            onClick={() => setSelectedMode('smart')}
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-8 text-left border-2 border-transparent hover:border-indigo-600 group"
          >
            <div className="flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-lg mb-6 group-hover:bg-indigo-600">
              <Target className="w-6 h-6 text-indigo-600 group-hover:text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">🎯 Smart Form</h2>
            <p className="text-gray-600 mb-4">
              Complete form with intelligent defaults and smart suggestions
            </p>
            <div className="space-y-2 text-sm text-gray-500">
              <p>✓ Full job details</p>
              <p>✓ Smart defaults (Full-time, Mid-level)</p>
              <p>✓ Optional salary range</p>
              <p>✓ Character count guide</p>
            </div>
            <div className="mt-6 text-indigo-600 font-semibold">
              Complete posting →
            </div>
          </button>

          <button
            onClick={() => setSelectedMode('template')}
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-8 text-left border-2 border-transparent hover:border-indigo-600 group"
          >
            <div className="flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-lg mb-6 group-hover:bg-indigo-600">
              <FileText className="w-6 h-6 text-indigo-600 group-hover:text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">📋 Templates</h2>
            <p className="text-gray-600 mb-4">
              Choose from 6 professional job templates and customize
            </p>
            <div className="space-y-2 text-sm text-gray-500">
              <p>✓ 6 professional templates</p>
              <p>✓ Pre-written descriptions</p>
              <p>✓ Fully customizable</p>
              <p>✓ Perfect for beginners</p>
            </div>
            <div className="mt-6 text-indigo-600 font-semibold">
              Use template →
            </div>
          </button>
        </div>

        <div className="mt-12 bg-blue-50 border border-blue-200 rounded-lg p-6 text-center">
          <p className="text-gray-700">
            Not sure which one to choose? Try{' '}
            <button
              onClick={() => setSelectedMode('quick')}
              className="text-indigo-600 font-semibold hover:underline"
            >
              Quick Post
            </button>
            {' '}for speed or{' '}
            <button
              onClick={() => setSelectedMode('template')}
              className="text-indigo-600 font-semibold hover:underline"
            >
              Templates
            </button>
            {' '}for guidance
          </p>
        </div>
      </div>
    </div>
  );
}
