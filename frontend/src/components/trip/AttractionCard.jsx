import { useState } from "react";
import { MapPin, Clock, Ticket, Shuffle, Ban, Trash2, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { inr, useApi, errMsg } from "@/lib/api";

const ToggleIcon = ({ busy, closed }) => {
  if (busy) return <Loader2 size={14} className="animate-spin" />;
  return closed ? <Sparkles size={14} /> : <Ban size={14} />;
};

export default function AttractionCard({ a, index, onReroute, trip, day, onUpdate }) {
  const api = useApi();
  const [busy, setBusy] = useState("");

  const act = async (action) => {
    setBusy(action);
    try {
      const res = await api("post", `/trips/${trip.id}/reroute`, { day: day.day, attraction_id: a.id, action });
      onUpdate(res.trip);
    } catch (e) { toast.error(errMsg(e)); }
    setBusy("");
  };

  return (
    <li className="fade-up" style={{ animationDelay: `${index * 0.06}s` }} data-testid={`attraction-card-${index}`}>
      <div className="flex items-center gap-2 mb-2 pl-1">
        <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold grid place-items-center">{index + 1}</span>
        <span className="route-blue text-sm font-semibold flex items-center gap-1" data-testid="route-distance-text">
          <MapPin size={14} />{a.road_exact ? `${a.distance_km} km by road · ${a.travel_min} min drive` : `≈${a.distance_km} km (estimate) · ~${a.travel_min} min`} {index === 0 ? "from city centre" : "from previous stop"}
        </span>
      </div>
      <div className={`bg-white rounded-3xl border overflow-hidden flex flex-col sm:flex-row hover:shadow-md transition-shadow ${a.is_closed ? "border-red-300" : "border-slate-200"}`}>
        <div className="relative sm:w-56 h-48 sm:h-auto shrink-0">
          <img src={a.image} alt={a.name} className={`w-full h-full object-cover ${a.is_closed ? "grayscale" : ""}`} />
          <span className={`absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full ${a.is_closed ? "bg-red-500 text-white" : "bg-emerald-500 text-white"}`} data-testid="attraction-status-badge">
            {a.is_closed ? "Closed this day" : "Open"}
          </span>
        </div>
        <div className="p-5 flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">{a.category}{a.rerouted && " · New pick"}</span>
              <h3 className="text-lg sm:text-xl font-semibold leading-tight" data-testid="attraction-name">{a.name}</h3>
            </div>
            <span className="shrink-0 flex items-center gap-1 text-sm font-semibold bg-stone-100 rounded-full px-3 py-1" data-testid="attraction-fee">
              <Ticket size={14} />{a.entry_fee_inr ? inr(a.entry_fee_inr) : "Free"}
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">{a.description}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-slate-500">
            <span className="flex items-center gap-1"><Clock size={13} />{a.timings}</span>
            <span>~{a.duration_hrs} hrs · best {a.best_time?.toLowerCase()}</span>
            {a.closed_on?.length > 0 && <span>Closed: {a.closed_on.join(", ")}</span>}
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            <button onClick={onReroute} data-testid={`reroute-attraction-${index}`} className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold transition-colors ${a.is_closed ? "bg-red-600 text-white hover:bg-red-500" : "bg-teal-700 text-white hover:bg-teal-600"}`}>
              <Shuffle size={14} />Re-route
            </button>
            <button onClick={() => act("toggle_closed")} disabled={!!busy} data-testid={`mark-closed-${index}`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border border-slate-200 hover:bg-stone-100">
              <ToggleIcon busy={busy === "toggle_closed"} closed={a.is_closed} />{a.is_closed ? "Mark open" : "Mark closed"}
            </button>
            <button onClick={() => act("remove")} disabled={!!busy} data-testid={`remove-attraction-${index}`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border border-slate-200 hover:bg-stone-100 text-slate-600">
              {busy === "remove" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}Skip
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
