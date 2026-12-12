import { useState } from "react";
import { Route, IndianRupee, Wand2, Bus } from "lucide-react";
import { inr } from "@/lib/api";
import AttractionCard from "./AttractionCard";
import RestaurantList from "./RestaurantList";
import RerouteDialog from "./RerouteDialog";
import TipCard from "@/components/tips/TipCard";

export default function DayPlan({ trip, day, onUpdate, tips = [] }) {
  const [reroute, setReroute] = useState(null);
  const distanceFirst = day.priority === "distance";
  const names = day.attractions.map((a) => a.name);
  const dayTips = tips.filter((t) => names.includes(t.attraction)).slice(0, 3);

  return (
    <div className="space-y-5" data-testid={`day-plan-${day.day}`}>
      <div className="bg-white rounded-3xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Day {day.day}: {day.theme}</h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
              <span className="route-blue font-semibold flex items-center gap-1" data-testid="day-total-distance"><Route size={15} />{day.road_exact ? "" : "≈"}{day.total_distance_km} km {day.road_exact ? "by road" : "route"}</span>
              <span className="flex items-center gap-1 text-slate-700" data-testid="day-total-cost"><IndianRupee size={14} />{inr(day.cost.total)} for the day</span>
              <span className="flex items-center gap-1 text-slate-500"><Bus size={14} />Local travel {inr(day.cost.transport)}</span>
            </div>
          </div>
          <button onClick={() => setReroute({ day: day.day })} data-testid={`re-route-button-day-${day.day}`}
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-teal-700 text-teal-800 text-sm font-semibold hover:bg-teal-50 transition-colors">
            <Wand2 size={16} /> Re-modify day
          </button>
        </div>
        <div className={`mt-4 text-sm rounded-xl px-4 py-2.5 ${distanceFirst ? "bg-blue-50 text-blue-800" : "bg-amber-50 text-amber-800"}`} data-testid="day-priority-note">
          {distanceFirst
            ? `Entry fees (${inr(day.cost.attractions)}) fit your daily budget, so stops are ordered by shortest distance.`
            : `Entry fees (${inr(day.cost.attractions)}) exceed your daily budget (${inr(day.budget_per_day)}), so cheaper places come first.`}
        </div>
        {day.closed_count > 0 && (
          <div className="mt-3 text-sm rounded-xl px-4 py-2.5 bg-red-50 text-red-700" data-testid="day-closed-alert">
            {day.closed_count} place(s) are closed on this day — use “Re-route” on the card to swap them.
          </div>
        )}
      </div>

      <ol className="relative space-y-4">
        {day.attractions.map((a, i) => (
          <AttractionCard key={a.id} a={a} index={i} onReroute={() => setReroute({ day: day.day, attraction: a })} trip={trip} day={day} onUpdate={onUpdate} />
        ))}
      </ol>

      {dayTips.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5" data-testid="day-traveller-tips">
          <h3 className="text-xl font-semibold">Tips from travellers for today</h3>
          <div className="mt-3 space-y-3">{dayTips.map((t) => <TipCard key={t.id} tip={t} compact />)}</div>
        </div>
      )}
      <RestaurantList restaurants={day.restaurants || []} />
      <RerouteDialog target={reroute} trip={trip} onClose={() => setReroute(null)} onUpdate={onUpdate} />
    </div>
  );
}
