import { analyzeCropImage } from "@/lib/openai";
import { encodeDiagnosis } from "@/lib/report-link";
import type { Diagnosis } from "@/types/diagnosis";

export interface DiagnosisResult {
  diagnosis: Diagnosis;
  reportUrl: string;
}

/**
 * Full Day 3 flow: analyze the crop image, then build the shareable report URL
 * with the diagnosis base64url-encoded into the path (no database — the report
 * page decodes it straight from the URL).
 *
 * @param baseUrl the app's public origin, e.g. process.env.NEXT_PUBLIC_APP_URL.
 */
export async function diagnoseAndBuildReportUrl(
  imageBase64: string,
  question: string,
  baseUrl: string,
): Promise<DiagnosisResult> {
  const diagnosis = await analyzeCropImage(imageBase64, question);
  const encoded = encodeDiagnosis(diagnosis);
  const reportUrl = `${baseUrl.replace(/\/$/, "")}/report/${encoded}`;

  return { diagnosis, reportUrl };
}
