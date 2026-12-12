import { inr } from "@/lib/api";

const Row = ({ label, value, color }) => (
  <div className="flex items-center justify-between text-sm py-1.5">
    <span className="flex items-center gap-2 text-slate-600"><span className={`w-2.5 h-2.5 rounded-full ${color}`} />{label}</span>
    <span className="font-semibold">{inr(value)}</span>
  </div>
);

export default function BudgetCard({ totals, stayArea, perNight }) {
  const pct = Math.min(100, Math.round((totals.total / Math.max(totals.budget, 1)) * 100));
  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5" data-testid="budget-card">
      <div className="flex justify-between items-end">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Estimated trip cost</div>
          <div className="text-3xl font-display font-bold mt-1" data-testid="budget-total">{inr(totals.total)}</div>
        </div>
        <span className={`text-sm font-semibold px-3 py-1 rounded-full ${totals.within_budget ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`} data-testid="budget-status">
          {totals.within_budget ? `${inr(totals.remaining)} left` : `${inr(-totals.remaining)} over`}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-stone-100 mt-4 overflow-hidden">
        <div className={`h-full rounded-full ${totals.within_budget ? "bg-teal-600" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="text-xs text-slate-500 mt-1.5">{pct}% of your {inr(totals.budget)} budget</div>
      <div className="mt-4 divide-y divide-slate-100">
        <Row label="Entry fees" value={totals.attractions} color="bg-amber-500" />
        <Row label="Food" value={totals.food} color="bg-orange-600" />
        <Row label="Local transport" value={totals.transport} color="bg-blue-600" />
        <Row label={`Stay (${inr(perNight)}/night)`} value={totals.stay} color="bg-teal-600" />
      </div>
      <div className="route-blue text-sm font-semibold mt-3">Total sightseeing distance: {totals.distance_km} km</div>
      {stayArea && <p className="text-xs text-slate-500 mt-2">Where to stay: {stayArea}</p>}
    </div>
  );
}
