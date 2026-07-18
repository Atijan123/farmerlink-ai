export default function ActionPlan({ title, steps }: { title: string; steps: string[] }) {
  if (steps.length === 0) return null;
  return <section><h3 className="mb-4 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-800">{title}</h3><ol className="space-y-3">{steps.map((step, index) => <li key={step} className="flex gap-3 text-sm leading-6 text-stone-700"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{index + 1}</span><span>{step}</span></li>)}</ol></section>;
}