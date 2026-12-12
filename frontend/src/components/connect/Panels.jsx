import { Check, X, MessageCircle } from "lucide-react";
import { Avatar } from "./Avatar";

export const RequestsPanel = ({ incoming, onRespond }) => (
  <div className="bg-white rounded-3xl border border-slate-200 p-5" data-testid="incoming-requests">
    <h3 className="font-semibold text-lg">Requests</h3>
    {!incoming.length && <p className="text-sm text-slate-500 mt-2">No pending requests.</p>}
    {incoming.map((c) => (
      <div key={c.id} className="flex items-center gap-3 mt-3">
        <Avatar p={c.other} size="w-10 h-10" />
        <span className="flex-1 text-sm font-medium truncate">{c.other.name}</span>
        <button onClick={() => onRespond(c, true)} aria-label={`Accept ${c.other.name}`} className="p-2 rounded-full bg-teal-700 text-white" data-testid={`accept-request-${c.id}`}><Check size={14} /></button>
        <button onClick={() => onRespond(c, false)} aria-label={`Decline ${c.other.name}`} className="p-2 rounded-full border" data-testid={`decline-request-${c.id}`}><X size={14} /></button>
      </div>
    ))}
  </div>
);

export const ConnectionsPanel = ({ friends, onOpen }) => (
  <div className="bg-white rounded-3xl border border-slate-200 p-5" data-testid="my-connections">
    <h3 className="font-semibold text-lg">My connections</h3>
    {!friends.length && <p className="text-sm text-slate-500 mt-2">Connect with travellers to start chatting.</p>}
    {friends.map((c) => (
      <button key={c.id} onClick={() => onOpen(c.other)} className="w-full flex items-center gap-3 mt-3 text-left hover:bg-stone-50 rounded-xl p-1" data-testid={`connection-${c.other.user_id}`}>
        <Avatar p={c.other} size="w-10 h-10" />
        <span className="flex-1 text-sm font-medium truncate">{c.other.name}</span>
        <MessageCircle size={16} className="text-teal-700" />
      </button>
    ))}
  </div>
);
