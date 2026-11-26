import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";

export const metadata = {
  title: "Editorial Policy | AyurConnect",
  description: "How AyurConnect condition pages, herb profiles and Q&As are written, medically reviewed and kept up to date by qualified BAMS/MD Ayurveda doctors.",
  alternates: { canonical: "https://ayurconnect.com/editorial-policy" },
};

export default function EditorialPolicyPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Home", path: "/" }, { name: "Editorial Policy", path: "/editorial-policy" }])} />
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-4">Editorial Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: December 2026</p>
        <section className="prose prose-lg dark:prose-invert">
          <h2>Purpose</h2>
          <p>AyurConnect publishes clinical content to help patients make informed decisions about Ayurvedic care. All clinical content is written and reviewed by qualified Ayurveda practitioners.</p>
          <h2>Who writes the content</h2>
          <p>Condition pages and herb profiles are drafted by BAMS-qualified writers or by members of the AyurConnect editorial team working from primary sources (classical texts, CCRAS publications, and peer-reviewed research). Q&A answers are written directly by the answering doctor.</p>
          <h2>Medical review process</h2>
          <p>Every condition page and herb profile is reviewed by a member of our <a href="/medical-review-board">Medical Review Board</a> before publication. The reviewer name, qualification, and registration number appear in the byline. No page carries a Medically reviewed attribution unless a named, registered doctor has actually read and approved it.</p>
          <h2>Update cycle</h2>
          <p>Condition pages are reviewed every 6-12 months, or sooner when new AYUSH or international research is published. The Last reviewed date on each page reflects the date a reviewer actually re-read and confirmed the content.</p>
          <h2>Sources and citations</h2>
          <p>Research citations link to the original source: PubMed, DOI, the AYUSH Research Portal, or CCRAS. Classical text references include chapter and verse. We do not cite secondary summaries as primary evidence.</p>
          <h2>Claim standards</h2>
          <p>We write what the evidence shows, not what it might suggest. We avoid language such as cures or matches metformin unless a high-quality controlled study supports it. Where evidence is limited, we say so. We acknowledge that Ayurveda works alongside modern medical care.</p>
          <h2>Corrections</h2>
          <p>To report a factual error, use our <a href="/corrections">corrections form</a>. We aim to investigate and respond within 5 business days.</p>
        </section>
      </main>
    </>
  );
}
