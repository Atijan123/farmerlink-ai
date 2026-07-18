import type { Diagnosis } from "@/types/diagnosis";

const styles = {
  low: "border-emerald-200 bg-emerald-50 text-emerald-800",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  high: "border-red-200 bg-red-50 text-red-800",
} as const;

export default function SeverityBadge({ severity }: { severity: Diagnosis["severity"] }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] ${styles[severity]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{severity} severity</span>;
}