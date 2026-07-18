import type { Metadata } from "next";
import ReportCard from "@/components/ReportCard";
import { decodeDiagnosis } from "@/lib/report-link";
import type { Diagnosis } from "@/types/diagnosis";

const mockDiagnosis: Diagnosis = {
  crop: "Tomato",
  disease: "Early blight",
  confidence: 0.91,
  severity: "medium",
  cause:
    "Early blight is a fungal disease that spreads quickly in warm, humid weather. It starts as brown spots on older leaves and can reduce your harvest if left untreated.",
  today: [
    "Remove the spotted leaves and place them away from your garden. Do not compost them.",
    "Water the soil around the plant, not the leaves, preferably early in the morning.",
  ],
  thisWeek: [
    "Apply a recommended fungicide, following the label instructions exactly.",
    "Add dry grass or mulch beneath plants to stop soil from splashing onto leaves.",
  ],
  prevention: [
    "Leave space between tomato plants so air can move freely.",
    "Rotate tomatoes to a different part of your garden next season.",
  ],
  region: "The Gambia",
};

// Give shared WhatsApp links a readable preview (title + description) instead
// of showing the raw base64 report id.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const d = decodeDiagnosis(id) ?? mockDiagnosis;
  const title = `${d.disease} on ${d.crop} — FarmerLink AI`;
  const description = `${d.severity.toUpperCase()} severity. ${d.cause}`;
  return {
    title,
    description,
    openGraph: { title, description, type: "article" },
  };
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const diagnosis = decodeDiagnosis(id) ?? mockDiagnosis;

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-xl">
        <p className="mb-5 text-center text-sm font-medium text-stone-500">
          Your crop health report
        </p>
        <ReportCard diagnosis={diagnosis} />
        <p className="mx-auto mt-6 max-w-sm text-center text-xs leading-5 text-stone-400">
          FarmerLink AI gives practical guidance, wherever you farm.
        </p>
      </div>
    </main>
  );
}