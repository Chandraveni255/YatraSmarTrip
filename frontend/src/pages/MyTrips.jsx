import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Plus, CalendarDays, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useApi, inr, errMsg } from "@/lib/api";

const STATUS_STYLE = {
  ready: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
  generating: "bg-amber-50 text-amber-700",
};

const TripCard = ({ t, onDelete }) => (
  <div className="bg-white rounded-3xl border border-slate-200 p-5 hover:shadow-md transition-shadow" data-testid={`trip-card-${t.id}`}>
    <div className="flex justify-between items-start">
      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLE[t.status] || STATUS_STYLE.generating}`}>{t.status}</span>
      <button onClick={() => onDelete(t.id)} aria-label="Delete trip" className="text-slate-400 hover:text-red-600" data-testid={`delete-trip-${t.id}`}><Trash2 size={16} /></button>
    </div>
    <h3 className="text-xl font-semibold mt-3">{t.destination_name || t.destination}</h3>
    <div className="text-sm text-slate-600 mt-1 flex items-center gap-1.5"><CalendarDays size={14} />{t.start_date} · {t.num_days} days</div>
    <div className="text-sm mt-1">Budget {inr(t.budget)}{t.plan?.totals && <> · Est. {inr(t.plan.totals.total)}</>}</div>
    <Link to={`/trip/${t.id}`} className="inline-block mt-4 text-sm font-semibold text-teal-700 hover:underline" data-testid={`open-trip-${t.id}`}>Open plan →</Link>
  </div>
);

const TripList = ({ trips, onDelete }) => {
  if (!trips) return <Loader2 className="animate-spin mt-10 text-teal-700" />;
  if (!trips.length) return <div className="mt-10 bg-white rounded-3xl border p-10 text-center text-slate-600" data-testid="no-trips">No trips yet — plan your first one!</div>;
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-8">
      {trips.map((t) => <TripCard key={t.id} t={t} onDelete={onDelete} />)}
    </div>
  );
};

export default function MyTrips() {
  const api = useApi();
  const [trips, setTrips] = useState(null);

  useEffect(() => {
    api("get", "/trips").then(setTrips).catch((e) => { toast.error(errMsg(e)); setTrips([]); });
  }, [api]);

  const del = async (id) => {
    if (!window.confirm("Delete this trip plan? This can't be undone.")) return;
    try {
      await api("delete", `/trips/${id}`);
      setTrips((t) => t.filter((x) => x.id !== id));
      toast.success("Trip deleted");
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <main className="heritage-bg min-h-screen" data-testid="my-trips-page">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex justify-between items-end gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">My trips</h1>
            <p className="text-slate-600 mt-2">Every plan you've made, saved automatically.</p>
          </div>
          <Link to="/" className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-teal-700 text-white font-semibold text-sm hover:bg-teal-600" data-testid="new-trip-button"><Plus size={16} />New trip</Link>
        </div>
        <TripList trips={trips} onDelete={del} />
      </div>
    </main>
  );
}
