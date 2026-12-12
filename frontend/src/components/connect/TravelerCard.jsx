import { UserPlus, MessageCircle, MapPin, Clock } from "lucide-react";
import { Avatar } from "./Avatar";

const Chips = ({ p }) => {
  const visited = p.places || [];
  const planning = p.planning || [];
  return (
    <div className="flex flex-wrap gap-1.5 mt-3">
      {visited.map((x) => <span key={`v-${x}`} className="text-xs bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full">Visited {x}</span>)}
      {planning.map((x) => <span key={`p-${x}`} className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">Planning {x}</span>)}
      {!visited.length && !planning.length && <span className="text-xs text-slate-400">No trips yet</span>}
    </div>
  );
};

const ConnectAction = ({ p, onConnect, onMessage }) => {
  const c = p.connection;
  if (!c) {
    return <button onClick={() => onConnect(p.user_id)} className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-teal-700 text-white text-sm font-semibold hover:bg-teal-600" data-testid={`connect-request-button-${p.user_id}`}><UserPlus size={15} />Connect</button>;
  }
  if (c.status === "accepted") {
    return <button onClick={() => onMessage(p)} className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-teal-700 text-teal-800 text-sm font-semibold hover:bg-teal-50" data-testid={`message-button-${p.user_id}`}><MessageCircle size={15} />Message</button>;
  }
  return <span className="flex items-center gap-1.5 text-sm text-amber-700" data-testid={`connect-pending-${p.user_id}`}><Clock size={15} />{c.outgoing ? "Request sent" : "Wants to connect"}</span>;
};

export default function TravelerCard({ p, onConnect, onMessage }) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 hover:shadow-md transition-shadow" data-testid={`traveler-card-${p.user_id}`}>
      <div className="flex gap-4 items-center">
        <Avatar p={p} />
        <div className="min-w-0">
          <div className="font-semibold text-lg truncate">{p.name}{p.sample && <span className="ml-2 text-[10px] uppercase bg-stone-100 text-slate-500 px-1.5 py-0.5 rounded">sample</span>}</div>
          {p.home_city && <div className="text-xs text-slate-500 flex items-center gap-1"><MapPin size={12} />{p.home_city}</div>}
        </div>
      </div>
      {p.bio && <p className="text-sm text-slate-600 mt-3">{p.bio}</p>}
      <Chips p={p} />
      <div className="mt-4"><ConnectAction p={p} onConnect={onConnect} onMessage={onMessage} /></div>
    </div>
  );
}
