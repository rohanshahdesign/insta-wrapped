import { App } from "@/components/App";
import { SITE_URL } from "@/lib/config/site";

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Insta Wrapped",
  url: SITE_URL,
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Any (web browser)",
  description:
    "A free Instagram Wrapped made from your own Instagram data export. Runs in your browser, no login, nothing uploaded.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Top people you interact with",
    "Reels watched and doomscroll sessions",
    "Estimated time on Instagram",
    "Peak hour and busiest month",
    "Instagram personality",
    "Shareable story-sized cards",
    "Processed locally in the browser",
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <App />
    </>
  );
}
