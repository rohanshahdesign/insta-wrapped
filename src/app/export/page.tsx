import type { Metadata } from "next";
import { ExportWalkthrough } from "@/components/ExportWalkthrough";

export const metadata: Metadata = {
  title: "How to export your Instagram data | Insta Wrapped",
  description:
    "Step by step: Profile, menu, Meta Account, Your information and permissions, Export your information, Export to device, Format JSON.",
};

export default function ExportPage() {
  return <ExportWalkthrough />;
}
