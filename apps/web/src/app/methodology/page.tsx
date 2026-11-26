import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";

export const metadata = {
  title: "Doctor Verification Methodology | AyurConnect",
  description:
    "How AyurConnect verifies Ayurveda doctor credentials — NCISM, KSMC, DHA, DOH and MOHAP registration checks, photo ID, and ongoing compliance.",
  alternates: { canonical: "https://ayurconnect.com/methodology" },
};

export default function MethodologyPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Home", path: "/" }, { name: "Methodology", path: "/methodology" }])} />
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-4">Doctor Verification Methodology</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: December 2026</p>
        <section className="prose prose-lg dark:prose-invert">
          <h2>1. Registration check</h2>
          <p>Every doctor listed on AyurConnect must supply their statutory registration number before their profile is published. We verify it against the relevant public register:</p>
          <ul>
            <li><strong>India:</strong> NCISM national register and the relevant State Medical Council (e.g. KSMC for Kerala).</li>
            <li><strong>UAE:</strong> Dubai Health Authority (DHA), Department of Health Abu Dhabi (DOH), or Ministry of Health and Prevention (MOHAP) licence portal.</li>
          </ul>
          <h2>2. Identity confirmation</h2>
          <p>We ask for a government-issued photo ID matching the name on the registration certificate. Documents are reviewed by a member of the AyurConnect team and not stored beyond the verification date.</p>
          <h2>3. Credential display</h2>
          <p>Once verified, the doctor profile shows the registration body, registration number, and a Verified stamp with date. The stamp is updated each time we re-confirm the licence is active.</p>
          <h2>4. Ongoing compliance</h2>
          <p>We re-check registrations every 12 months. A doctor whose registration lapses or is suspended has their profile immediately set to unpublished.</p>
          <h2>5. What we do not verify</h2>
          <p>AyurConnect verifies statutory registration only. We do not verify clinical outcomes, patient reviews, or the content of individual consultations.</p>
          <h2>Concerns or corrections</h2>
          <p>If you believe a doctor listing contains incorrect information, please use our <a href="/corrections">corrections form</a>. We aim to respond within 5 business days.</p>
        </section>
      </main>
    </>
  );
}
