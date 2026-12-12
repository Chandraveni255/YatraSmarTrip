import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Loader2, CalendarDays, Wallet, AlertTriangle } from "lucide-react";
import { inr, fmtDate } from "@/lib/api";
import { useTrip, useTips } from "@/hooks/useTrip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WeatherStrip from "@/components/trip/WeatherStrip";
import DayPlan from "@/components/trip/DayPlan";
import TripMap from "@/components/trip/TripMap";
import HeritagePanel from "@/components/trip/HeritagePanel";
import BudgetCard from "@/components/trip/BudgetCard";
import TipsWall from "@/components/tips/TipsWall";

const FAILED_COPY = {
  missing: ["Trip not found", "It may have been deleted."],
  error: ["Couldn't load this trip", "Check your connection and refresh the page."],
  failed: ["We couldn't build this trip", "Please try again — a clearer place name helps."],
};
const TAB_CLS = "rounded-full px-5 py-2 data-[state=active]:bg-teal-700 data-[state=active]:text-white";

const Generating = ({ trip }) => (
  <div className="max-w-xl mx-auto text-center py-28 px-4" data-testid="trip-generating">
    <Loader2 className="mx-auto animate-spin text-teal-700" size={44} />
    <h2 className="mt-6 text-2xl font-bold">Crafting your {trip?.destination} trip…</h2>
    <p className="text-slate-600 mt-2">Picking the famous sights, checking timings, entry fees and the best food stops. This takes about a minute.</p>
  </div>
);

const TripFailed = ({ status }) => {
  const [title, hint] = FAILED_COPY[status] || FAILED_COPY.failed;
  return (
    <div className="max-w-xl mx-auto text-center py-28 px-4" data-testid="trip-failed">
      <AlertTriangle className="mx-auto text-amber-600" size={40} />
      <h2 className="mt-4 text-2xl font-bold">{title}</h2>
      <p className="text-slate-600 mt-2">{hint}</p>
      <Link to="/" className="inline-block mt-6 px-6 py-3 rounded-full bg-teal-700 text-white" data-testid="trip-retry-link">Plan again</Link>
    </div>
  );
};

const TripHeader = ({ trip }) => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
    <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md">{trip.plan.is_india ? "Incredible India" : "Smart trip"}</span>
    <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight" data-testid="trip-destination-title">{trip.plan.destination}</h1>
    <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
      <span className="flex items-center gap-1.5"><CalendarDays size={16} />{trip.start_date} → {trip.end_date} · {trip.num_days} days</span>
      <span className="flex items-center gap-1.5"><Wallet size={16} />Budget {inr(trip.budget)}</span>
    </div>
    <p className="mt-4 text-slate-700 max-w-3xl leading-relaxed">{trip.plan.summary}</p>
  </section>
);

const DaySelector = ({ days, active, onSelect }) => (
  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
    {days.map((d) => (
      <button key={d.day} onClick={() => onSelect(d.day)} data-testid={`day-tab-${d.day}`}
        className={`shrink-0 px-4 py-2.5 rounded-2xl border text-left transition-colors ${d.day === active ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-200 hover:bg-stone-50"}`}>
        <div className="text-xs opacity-70">{fmtDate(d.date)}</div>
        <div className="font-semibold text-sm">Day {d.day}</div>
      </button>
    ))}
  </div>
);

const placeOf = (trip) => (trip?.plan?.destination || "").split(",")[0].trim();
const attractionNames = (plan) => [...new Set(plan.days.flatMap((d) => d.attractions.map((a) => a.name)))];

export default function TripPage() {
  const { id } = useParams();
  const { trip, setTrip, saveRoad } = useTrip(id);
  const place = placeOf(trip);
  const [tips, setTips] = useTips(place);
  const [activeDay, setActiveDay] = useState(1);

  if (!trip || trip.status === "generating") return <Generating trip={trip} />;
  if (trip.status !== "ready") return <TripFailed status={trip.status} />;

  const plan = trip.plan;
  const day = plan.days.find((d) => d.day === activeDay) || plan.days[0];
  return (
    <main className="heritage-bg min-h-screen pb-20" data-testid="trip-page">
      <TripHeader trip={trip} />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-6"><WeatherStrip trip={trip} /></section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-8">
        <Tabs defaultValue="plan">
          <TabsList className="bg-white border border-slate-200 rounded-full p-1 h-auto">
            <TabsTrigger value="plan" className={TAB_CLS} data-testid="tab-plan">Day plan</TabsTrigger>
            <TabsTrigger value="culture" className={TAB_CLS} data-testid="tab-culture">Culture & heritage</TabsTrigger>
            <TabsTrigger value="tips" className={TAB_CLS} data-testid="tab-tips">Traveller tips{tips.length ? ` (${tips.length})` : ""}</TabsTrigger>
          </TabsList>
          <TabsContent value="plan" className="mt-6">
            <DaySelector days={plan.days} active={day.day} onSelect={setActiveDay} />
            <div className="grid lg:grid-cols-[1.25fr_1fr] gap-6 mt-5">
              <DayPlan trip={trip} day={day} onUpdate={setTrip} tips={tips} />
              <div className="space-y-6 lg:sticky lg:top-20 self-start">
                <TripMap day={day} center={plan.center} onRoad={saveRoad} />
                <BudgetCard totals={plan.totals} stayArea={plan.best_area_to_stay} perNight={plan.stay_per_night_inr} />
              </div>
            </div>
          </TabsContent>
          <TabsContent value="culture" className="mt-6"><HeritagePanel plan={plan} /></TabsContent>
          <TabsContent value="tips" className="mt-6">
            <TipsWall place={place} attractions={attractionNames(plan)} tips={tips} setTips={setTips} />
          </TabsContent>
        </Tabs>
      </section>
    </main>
  );
}
