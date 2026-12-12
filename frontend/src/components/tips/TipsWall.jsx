import { toast } from "sonner";
import { useApi, errMsg } from "@/lib/api";
import TipCard from "./TipCard";
import TipForm from "./TipForm";

export default function TipsWall({ place, attractions, tips, setTips }) {
  const api = useApi();

  const like = async (tip) => {
    try {
      const { liked, like_count } = await api("post", `/tips/${tip.id}/like`);
      setTips((ts) => ts.map((t) => (t.id === tip.id ? { ...t, liked, like_count } : t)));
    } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (tip) => {
    if (!window.confirm("Delete this tip?")) return;
    try {
      await api("delete", `/tips/${tip.id}`);
      setTips((ts) => ts.filter((t) => t.id !== tip.id));
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start" data-testid="tips-wall">
      <div className="lg:sticky lg:top-20">
        <TipForm place={place} attractions={attractions} onPosted={(t) => setTips((ts) => [{ ...t, like_count: 0, liked: false, mine: true }, ...ts])} />
      </div>
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Traveller tips for {place} <span className="text-slate-400 font-normal text-lg">({tips.length})</span></h2>
        {!tips.length && <div className="bg-white rounded-3xl border p-8 text-center text-slate-500" data-testid="no-tips">No tips yet — be the first to share one.</div>}
        <div className="columns-1 md:columns-2 gap-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
          {tips.map((t) => <TipCard key={t.id} tip={t} onLike={like} onDelete={del} />)}
        </div>
      </div>
    </div>
  );
}
