import { UtensilsCrossed, MapPin } from "lucide-react";
import { inr } from "@/lib/api";

export default function RestaurantList({ restaurants }) {
  if (!restaurants.length) return null;
  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5" data-testid="restaurant-list">
      <h3 className="text-xl font-semibold flex items-center gap-2"><UtensilsCrossed size={20} className="text-amber-600" />Where to eat</h3>
      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        {restaurants.map((r, i) => (
          <div key={r.id} className="rounded-2xl bg-stone-50 border border-stone-100 p-4" data-testid={`restaurant-card-${i}`}>
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">{r.meal}</span>
              <span className="text-sm font-semibold">{inr(r.avg_cost_for_one_inr)}<span className="text-xs text-slate-500 font-normal">/person</span></span>
            </div>
            <div className="font-semibold mt-1">{r.name}</div>
            <div className="text-xs text-slate-500">{r.cuisine}</div>
            <div className="text-sm text-slate-700 mt-2">Must try: <span className="font-medium">{r.must_try}</span></div>
            {r.distance_km != null && <div className="route-blue text-xs font-semibold mt-2 flex items-center gap-1"><MapPin size={12} />{r.distance_km} km from nearest stop</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
