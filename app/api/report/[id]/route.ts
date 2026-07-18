import { decodeDiagnosis } from "@/lib/report-link";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const diagnosis = decodeDiagnosis(id);

  if (!diagnosis) {
    return Response.json({ error: "Diagnosis not found" }, { status: 404 });
  }

  return Response.json(diagnosis);
}