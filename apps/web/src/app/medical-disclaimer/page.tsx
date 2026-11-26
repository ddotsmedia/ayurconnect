import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";

export const metadata = {
  title: "Medical Disclaimer | AyurConnect",
  description: "AyurConnect provides educational Ayurveda content and a directory of verified practitioners. It is not a substitute for professional medical advice.",
  alternates: { canonical: "https://ayurconnect.com/medical-disclaimer" },
};

export default function MedicalDisclaimerPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Home", path: "/" }, { name: "Medical Disclaimer", path: "/medical-disclaimer" }])} />
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-4">Medical Disclaimer</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: December 2026</p>
        <section className="prose prose-lg dark:prose-invert">
          <h2>What AyurConnect is</h2>
          <p>AyurConnect is an educational platform and doctor-discovery service. It publishes information about Ayurvedic medicine, lists verified Ayurveda practitioners, and provides a channel for patients to ask doctors questions.</p>
          <h2>What AyurConnect is not</h2>
          <p>Nothing on this website constitutes medical advice, diagnosis, or treatment. Reading a condition page, herb profile, or answered Q&amp;A is not the same as consulting a doctor. AyurConnect does not practise medicine and is not a substitute for a qualified healthcare professional.</p>
          <h2>Consult a qualified practitioner</h2>
          <p>Always consult a registered Ayurveda doctor or other qualified healthcare professional before starting, stopping, or changing any treatment or medicine — including Ayurvedic medicines and herbs. Never delay seeking medical advice because of something you read on this site.</p>
          <h2>Herb and medicine information</h2>
          <p>Herb and formulation profiles describe traditional uses and available research. They do not constitute a prescription. Dosages depend on individual constitution (Prakriti), current health status, and other factors that only a qualified vaidya can assess. Some herbs can interact with prescription medicines or be contraindicated in certain conditions.</p>
          <h2>Emergency situations</h2>
          <p>If you believe you have a medical emergency, call your local emergency services immediately. Do not use AyurConnect in an emergency.</p>
          <h2>Accuracy of information</h2>
          <p>We make every effort to keep content accurate and up to date. Check the Last reviewed date on each page. If you believe any information is incorrect, please use our <a href="/corrections">corrections form</a>.</p>
        </section>
      </main>
    </>
  );
}
