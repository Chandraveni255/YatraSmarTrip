import { useEffect, useMemo, useState } from "react";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { useApi, errMsg } from "@/lib/api";

export default function TipForm({ place, attractions, onPosted }) {
  const api = useApi();
  const [text, setText] = useState("");
  const [attraction, setAttraction] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const pick = (e) => {
    const chosen = [...files, ...Array.from(e.target.files || [])].slice(0, 4);
    if (chosen.some((f) => f.size > 6 * 1024 * 1024)) return toast.error("Each photo must be under 6 MB");
    setFiles(chosen);
    e.target.value = "";
  };

  const submit = async (e) => {
    e.preventDefault();
    if (text.trim().length < 3) return toast.error("Write a short tip first");
    setBusy(true);
    const fd = new FormData();
    fd.append("place", place);
    fd.append("text", text.trim());
    if (attraction) fd.append("attraction", attraction);
    files.forEach((f) => fd.append("photos", f));
    try {
      const tip = await api("post", "/tips", fd);
      onPosted(tip);
      setText(""); setAttraction(""); setFiles([]);
      toast.success("Thanks for sharing your tip!");
    } catch (err) { toast.error(errMsg(err)); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3" data-testid="tip-form">
      <h3 className="font-semibold text-lg">Been to {place}? Share a tip</h3>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1500} placeholder="Best time to go, hidden spots, what to avoid, local food…"
        className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40" data-testid="tip-text-input" />
      <select value={attraction} onChange={(e) => setAttraction(e.target.value)} className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm bg-white" data-testid="tip-attraction-select">
        <option value="">General tip about {place}</option>
        {attractions.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      {files.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {previews.map((src, i) => (
            <div key={src} className="relative">
              <img src={src} alt="preview" className="w-20 h-20 rounded-xl object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-slate-900 text-white grid place-items-center"><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <label className="flex items-center gap-1.5 px-4 h-11 rounded-full border border-slate-200 text-sm cursor-pointer hover:bg-stone-50 focus-within:ring-2 focus-within:ring-teal-600/40" data-testid="tip-photo-label">
          <ImagePlus size={16} />Add photos ({files.length}/4)
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pick} className="sr-only" data-testid="tip-photo-input" disabled={files.length >= 4} />
        </label>
        <button disabled={busy} className="flex-1 h-11 rounded-full bg-teal-700 hover:bg-teal-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-70" data-testid="tip-submit-button">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}Post tip
        </button>
      </div>
    </form>
  );
}
