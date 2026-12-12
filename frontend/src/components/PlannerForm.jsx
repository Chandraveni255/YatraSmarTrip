import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { MapPin, Wallet, CalendarDays, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useApi, errMsg, localISO } from "@/lib/api";

const STYLES = ["budget", "balanced", "comfort"];
const INTERESTS = ["Heritage", "Temples", "Nature", "Food", "Shopping", "Adventure", "Museums"];
const iso = localISO;
const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

const Field = ({ icon: Icon, label, children }) => (
  <label className="block">
    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5"><Icon size={14} />{label}</span>
    {children}
  </label>
);

const inputCls = "w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-base focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600";

export default function PlannerForm({ destination, setDestination }) {
  const [budget, setBudget] = useState(15000);
  const [start, setStart] = useState(plus(7));
  const [end, setEnd] = useState(plus(9));
  const [style, setStyle] = useState("balanced");
  const [interests, setInterests] = useState(["Heritage", "Food"]);
  const [busy, setBusy] = useState(false);
  const { isSignedIn } = useAuth();
  const api = useApi();
  const nav = useNavigate();

  const toggle = (i) => setInterests((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));

  const submit = async (e) => {
    e.preventDefault();
    if (!isSignedIn) { toast("Sign in to create and save your trip"); return nav("/sign-in"); }
    if (end < start) return toast.error("End date must be after start date");
    setBusy(true);
    try {
      const t = await api("post", "/trips", { destination, budget: Number(budget), start_date: start, end_date: end, style, interests });
      nav(`/trip/${t.id}`);
    } catch (err) { toast.error(errMsg(err)); setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="bg-white/95 backdrop-blur rounded-3xl shadow-xl border border-stone-200 p-5 sm:p-7 space-y-5" data-testid="planner-form">
      <Field icon={MapPin} label="Where to?">
        <input required minLength={2} maxLength={120} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. Jaipur, Hampi, Goa, Paris" className={inputCls} data-testid="destination-input" />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field icon={Wallet} label="Budget (₹)">
          <input type="number" min={500} required value={budget} onChange={(e) => setBudget(e.target.value)} className={inputCls} data-testid="budget-inr-input" />
        </Field>
        <Field icon={CalendarDays} label="Start date">
          <input type="date" required value={start} min={iso(new Date())} onChange={(e) => setStart(e.target.value)} className={inputCls} data-testid="start-date-input" />
        </Field>
        <Field icon={CalendarDays} label="End date">
          <input type="date" required value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={inputCls} data-testid="end-date-input" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">Style</span>
        {STYLES.map((s) => (
          <button type="button" key={s} onClick={() => setStyle(s)} data-testid={`style-${s}`}
            className={`px-3.5 py-1.5 rounded-full text-sm capitalize border transition-colors ${style === s ? "bg-slate-900 text-white border-slate-900" : "border-slate-200 hover:bg-stone-100"}`}>{s}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">Interests</span>
        {INTERESTS.map((i) => (
          <button type="button" key={i} onClick={() => toggle(i)} data-testid={`interest-${i.toLowerCase()}`}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${interests.includes(i) ? "bg-amber-50 text-amber-800 border-amber-300" : "border-slate-200 hover:bg-stone-100"}`}>{i}</button>
        ))}
      </div>
      <button disabled={busy} className="w-full h-14 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-70" data-testid="generate-trip-button">
        {busy ? <Loader2 className="animate-spin" /> : <Sparkles size={20} />} Plan my smart trip
      </button>
    </form>
  );
}
