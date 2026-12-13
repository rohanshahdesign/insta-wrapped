import type { Metadata } from "next";
import { ExportWalkthrough } from "@/components/ExportWalkthrough";

const TITLE = "How to export your Instagram data (JSON), step by step";
const DESCRIPTION =
  "Download your Instagram data in nine taps: Profile menu, Meta Account, Your information and permissions, Export your information, Export to device, Format JSON. With annotated screenshots.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/export" },
  openGraph: { type: "article", siteName: "Insta Wrapped", url: "/export", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const HOWTO = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to export your Instagram data as JSON",
  description: DESCRIPTION,
  totalTime: "PT2M",
  step: [
    "Open your Instagram profile and tap the menu in the top-right corner.",
    "Tap Meta Account.",
    "Tap Your information and permissions.",
    "Tap Export your information.",
    "Tap Create export.",
    "Choose your Instagram account and tap Next.",
    "Choose Export to device.",
    "Set Format to JSON, Date range to Last year and Media quality to Low, then tap Start export.",
    "When it is ready, download the ZIP and drop it on Insta Wrapped.",
  ].map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
};

export default function ExportPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(HOWTO) }} />
      <ExportWalkthrough />
    </>
  );
}
