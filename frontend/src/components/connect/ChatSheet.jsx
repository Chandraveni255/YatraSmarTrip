import { useEffect, useRef, useState } from "react";
import { Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useApi, errMsg } from "@/lib/api";

export default function ChatSheet({ person, onClose }) {
  const api = useApi();
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const current = useRef(null);
  current.current = person?.user_id || null;

  useEffect(() => {
    setMsgs([]); setText("");
    if (!person) return;
    let live = true;
    const load = () => api("get", `/messages/${person.user_id}`).then((m) => live && setMsgs(m)).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => { live = false; clearInterval(t); };
  }, [person, api]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    const to = person.user_id;
    const draft = text;
    try {
      const m = await api("post", `/messages/${to}`, { text: draft });
      if (current.current === to) {
        setMsgs((x) => [...x, m]);
        setText((t) => (t === draft ? "" : t));
      }
    } catch (err) { toast.error(`Message not sent: ${errMsg(err)}`); }
    setSending(false);
  };

  return (
    <Sheet open={!!person} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col w-full sm:max-w-md" data-testid="chat-sheet">
        <SheetHeader><SheetTitle className="font-display">{person?.name}</SheetTitle></SheetHeader>
        <div className="flex-1 overflow-y-auto space-y-2 py-4 scrollbar-thin" data-testid="chat-messages">
          {!msgs.length && <p className="text-sm text-slate-500">Say hello and ask for their best tips!</p>}
          {msgs.map((m) => (
            <div key={m.id} className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-sm ${m.from_id === person?.user_id ? "bg-stone-100" : "bg-teal-700 text-white ml-auto"}`}>{m.text}</div>
          ))}
        </div>
        <form onSubmit={send} className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" className="flex-1 h-11 rounded-full border border-slate-200 px-4 focus:outline-none focus:ring-2 focus:ring-teal-600/40" data-testid="chat-input" />
          <button disabled={sending} aria-label="Send message" className="w-11 h-11 rounded-full bg-teal-700 text-white grid place-items-center disabled:opacity-60" data-testid="chat-send-button">{sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}</button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
