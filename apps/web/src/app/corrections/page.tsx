import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";

export const metadata = {
  title: "Report a Correction | AyurConnect",
  description: "Found an error in an AyurConnect condition page, herb profile, doctor listing or Q&A? Request a correction. We respond within 5 business days.",
  alternates: { canonical: "https://ayurconnect.com/corrections" },
};

export default function CorrectionsPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Home", path: "/" }, { name: "Corrections", path: "/corrections" }])} />
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-4">Report a Correction</h1>
        <p className="text-muted-foreground mb-8">
          We take accuracy seriously. If you have found a factual error, an outdated claim, or incorrect doctor information, please tell us. We aim to investigate and respond within 5 business days.
        </p>
        <section className="prose prose-lg dark:prose-invert mb-10">
          <h2>What to include</h2>
          <ul>
            <li>The URL of the page that contains the error</li>
            <li>A description of the error and what the correct information is</li>
            <li>A source or reference supporting the correction (if applicable)</li>
            <li>Your name and email (optional, but needed if you want a reply)</li>
          </ul>
          <h2>What happens next</h2>
          <p>A member of the editorial team reviews the report. If the correction is factual and can be verified, we update the page and note the change in our internal log. We update the Last reviewed date only when the content is substantively re-reviewed — not for typographical fixes.</p>
        </section>
        <div className="bg-muted/40 border rounded-lg p-6">
          <p className="font-medium mb-2">Send corrections to:</p>
          <a href="mailto:corrections@ayurconnect.com" className="text-primary underline underline-offset-4">
            corrections@ayurconnect.com
          </a>
          <p className="mt-4 text-sm text-muted-foreground">
            We read every report. Anonymous corrections are welcome, though we may not be able to respond without contact details.
          </p>
        </div>
      </main>
    </>
  );
}
