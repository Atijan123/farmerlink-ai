import type { Diagnosis } from "@/types/diagnosis";

export function encodeDiagnosis(diagnosis: Diagnosis): string {
  return Buffer.from(JSON.stringify(diagnosis), "utf8").toString("base64url");
}

export function decodeDiagnosis(encoded: string): Diagnosis | null {
  try {
    return JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Diagnosis;
  } catch {
    return null;
  }
}