import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";

export const metadata = {
  title: "Medical Review Board | AyurConnect",
  description: "Meet the BAMS and MD Ayurveda doctors who review and sign off all clinical content on AyurConnect — condition pages, herb profiles and Q&As.",
  alternates: { canonical: "https://ayurconnect.com/medical-review-board" },
};

const BOARD_MEMBERS = [
  {
    name: "Dr. [Name]",
    qualifications: "BAMS, MD (Kayachikitsa)",
    registration: "KSMC Reg. No. [XXXXX]",
    role: "Lead reviewer — Kayachikitsa & General Medicine",
    location: "Kerala, India",
  },
  {
    name: "Dr. [Name]",
    qualifications: "BAMS, MD (Stree Roga & Prasuti Tantra)",
    registration: "KSMC Reg. No. [XXXXX]",
    role: "Reviewer — Women's Health & Gynaecology",
    location: "Kerala, India",
  },
  {
    name: "Dr. [Name]",
    qualifications: "BAMS, DHA Licensed",
    registration: "DHA Licence No. [XXXXX]",
    role: "Reviewer — UAE Practice & Integrative Care",
    location: "Dubai, UAE",
  },
];

export default function MedicalReviewBoardPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Home", path: "/" }, { name: "Medical Review Board", path: "/medical-review-board" }])} />
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-4">Medical Review Board</h1>
        <p className="text-muted-foreground mb-8">
          Every condition page, herb profile and Q&amp;A on AyurConnect is reviewed and approved by a registered Ayurveda doctor before publication. Our Medical Review Board members sign their names to the content they review — their registration numbers are publicly listed and independently verifiable.
        </p>
        <div className="grid gap-6">
          {BOARD_MEMBERS.map((member, i) => (
            <div key={i} className="border rounded-lg p-6 flex flex-col gap-2">
              <h2 className="text-xl font-semibold">{member.name}</h2>
              <p className="text-muted-foreground text-sm">{member.qualifications}</p>
              <p className="text-sm"><span className="font-medium">Registration:</span> {member.registration}</p>
              <p className="text-sm"><span className="font-medium">Role:</span> {member.role}</p>
              <p className="text-sm text-muted-foreground">{member.location}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 prose prose-lg dark:prose-invert">
          <h2>How the review board works</h2>
          <p>Board members review content in their own speciality before it is published, and re-review condition pages every 6-12 months. Each reviewed page shows the reviewer name and the date of their last review. Board members are not paid to endorse any product or doctor listing — their role is editorial only.</p>
          <p>To apply to join the Medical Review Board, email <a href="mailto:reviewboard@ayurconnect.com">reviewboard@ayurconnect.com</a> with your CV, registration certificate and a sample clinical summary.</p>
        </div>
      </main>
    </>
  );
}
