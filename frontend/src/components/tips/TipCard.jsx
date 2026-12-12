import { Heart, BadgeCheck, Trash2, MapPin } from "lucide-react";
import { API, fmtDate } from "@/lib/api";

export default function TipCard({ tip, compact, onLike, onDelete }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white min-w-0 ${compact ? "p-3" : "p-5"}`} data-testid={`tip-card-${tip.id}`}>
      <div className="flex items-center gap-3">
        {tip.avatar ? <img src={tip.avatar} alt={tip.author} className="w-9 h-9 rounded-full object-cover" /> :
          <div className="w-9 h-9 rounded-full bg-teal-700 text-white grid place-items-center font-bold text-sm">{tip.author[0]}</div>}
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm flex items-center gap-1.5">
            {tip.author}
            {tip.verified && <span className="flex items-center gap-0.5 text-[11px] text-emerald-700 font-medium"><BadgeCheck size={13} />Visited</span>}
            {tip.sample && <span className="text-[10px] uppercase bg-stone-100 text-slate-500 px-1.5 py-0.5 rounded">sample</span>}
          </div>
          <div className="text-xs text-slate-500">{fmtDate(tip.created_at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</div>
        </div>
        {onDelete && tip.mine && (
          <button onClick={() => onDelete(tip)} aria-label="Delete tip" className="text-slate-400 hover:text-red-600" data-testid={`tip-delete-${tip.id}`}><Trash2 size={15} /></button>
        )}
      </div>
      {tip.attraction && <div className="route-blue text-xs font-semibold mt-2 flex items-center gap-1"><MapPin size={12} />{tip.attraction}</div>}
      <p className={`text-slate-700 mt-2 leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere] ${compact ? "text-sm line-clamp-3" : "text-sm"}`}>{tip.text}</p>
      {tip.photos?.length > 0 && (
        <div className={`grid gap-2 mt-3 ${tip.photos.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {tip.photos.slice(0, compact ? 2 : 4).map((p) => (
            <a key={p} href={`${API}/tip-photos/${p}`} target="_blank" rel="noreferrer">
              <img src={`${API}/tip-photos/${p}`} alt="Traveller upload" className={`w-full object-cover rounded-xl ${compact ? "h-28" : "h-44"}`} loading="lazy" />
            </a>
          ))}
        </div>
      )}
      {onLike && (
        <button onClick={() => onLike(tip)} className={`mt-3 flex items-center gap-1.5 text-sm ${tip.liked ? "text-rose-600" : "text-slate-500 hover:text-rose-600"}`} data-testid={`tip-like-${tip.id}`}>
          <Heart size={15} fill={tip.liked ? "currentColor" : "none"} />{tip.like_count} helpful
        </button>
      )}
    </div>
  );
}
