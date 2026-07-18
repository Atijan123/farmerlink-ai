import type { Diagnosis } from "@/types/diagnosis";

// SEEDED DEMO ONLY — this is NOT live cross-farmer aggregation.
//
// A small hardcoded set of recent "reports" stands in for a community feed.
// When a new diagnosis matches one of these by issue + region (count >= 2), we
// append a gentle "consider sharing this" nudge to the reply. In the pitch and
// in code, be honest: this demonstrates the outbreak-alert concept; it does not
// query real reports from other farmers.
interface SeededReport {
  crop: string;
  disease: string;
  region: string;
  count: number;
}

const SEEDED_REPORTS: SeededReport[] = [
  { crop: "Tomato", disease: "Early blight", region: "The Gambia", count: 4 },
  { crop: "Tomato", disease: "Late blight", region: "The Gambia", count: 2 },
  { crop: "Maize", disease: "Fall armyworm", region: "The Gambia", count: 6 },
  { crop: "Groundnut", disease: "Leaf spot", region: "The Gambia", count: 3 },
  { crop: "Pepper", disease: "Bacterial wilt", region: "The Gambia", count: 2 },
];

function normalize(s: string): string {
  return s.trim().toLowerCase();
}

/**
 * If the diagnosis matches a seeded outbreak (same disease + region, count >= 2),
 * return a short community-alert line to append to the reply. Otherwise null.
 */
export function outbreakAlert(diagnosis: Diagnosis): string | null {
  const region = diagnosis.region ?? "The Gambia";
  const match = SEEDED_REPORTS.find(
    (r) =>
      r.count >= 2 &&
      normalize(r.disease) === normalize(diagnosis.disease) &&
      normalize(r.region) === normalize(region),
  );
  if (!match) return null;

  return (
    `\n\n📢 *Community alert:* ${match.count} nearby farmers have reported ` +
    `${match.disease} on ${match.crop.toLowerCase()} in ${match.region} recently. ` +
    `Consider sharing this in your community WhatsApp group so others can check their crops.`
  );
}
