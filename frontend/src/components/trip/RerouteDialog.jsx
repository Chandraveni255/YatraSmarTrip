import { useState } from "react";
import { Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useApi, errMsg } from "@/lib/api";

const PREFS = [
  { id: "nearby", label: "Nearest place" },
  { id: "cheaper", label: "Cheaper / free" },
  { id: "heritage and culture", label: "Heritage & culture" },
  { id: "nature and outdoors", label: "Nature & outdoors" },
  { id: "food and markets", label: "Food & markets" },
  { id: "indoor, relaxed", label: "Indoor & relaxed" },
];

export default function RerouteDialog({ target, trip, onClose, onUpdate }) {
  const api = useApi();
  const [pref, setPref] = useState("nearby");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const a = target?.attraction;

  const go = async () => {
    setBusy(true);
    try {
      const res = await api("post", `/trips/${trip.id}/reroute`, { day: target.day, attraction_id: a?.id || null, preference: pref, note, action: "replace" });
      onUpdate(res.trip);
      toast.success(res.reason || "Plan updated");
      setNote("");
      onClose();
    } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="rounded-3xl" data-testid="reroute-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{a ? `Re-route: ${a.name}` : `Re-modify Day ${target?.day}`}</DialogTitle>
          <DialogDescription>{a ? "We'll swap this stop for another place that's open that day." : "We'll rebuild this day's stops around what you prefer."}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {PREFS.map((p) => (
            <button key={p.id} onClick={() => setPref(p.id)} data-testid={`reroute-pref-${p.id.split(" ")[0]}`}
              className={`px-3 py-2.5 rounded-xl border text-sm text-left transition-colors ${pref === p.id ? "border-teal-700 bg-teal-50 text-teal-900 font-semibold" : "border-slate-200 hover:bg-stone-50"}`}>{p.label}</button>
          ))}
        </div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything else? e.g. travelling with kids, want sunset spot" rows={2}
          className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40" data-testid="reroute-note-input" />
        <button onClick={go} disabled={busy} className="h-12 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-70" data-testid="reroute-submit-button">
          {busy ? <Loader2 className="animate-spin" size={18} /> : <Wand2 size={18} />}{busy ? "Finding the best option…" : "Update my plan"}
        </button>
      </DialogContent>
    </Dialog>
  );
}
