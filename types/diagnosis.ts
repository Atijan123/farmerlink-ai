export interface Diagnosis {
  crop: string;
  disease: string;
  confidence: number;
  severity: "low" | "medium" | "high";
  cause: string;
  today: string[];
  thisWeek: string[];
  prevention: string[];
  region?: string;
}