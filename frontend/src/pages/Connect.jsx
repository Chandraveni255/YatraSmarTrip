import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { useApi, errMsg } from "@/lib/api";
import ChatSheet from "@/components/connect/ChatSheet";
import TravelerCard from "@/components/connect/TravelerCard";
import { RequestsPanel, ConnectionsPanel } from "@/components/connect/Panels";

const showError = (err) => toast.error(errMsg(err));

function useConnectData() {
  const api = useApi();
  const [people, setPeople] = useState([]);
  const [conns, setConns] = useState([]);

  const load = useCallback(async (place) => {
    try {
      const [found, mine] = await Promise.all([
        api("get", "/travelers", null, place ? { place } : {}),
        api("get", "/connections"),
      ]);
      setPeople(found);
      setConns(mine);
    } catch (err) {
      showError(err);
    }
  }, [api]);

  useEffect(() => { load(""); }, [load]);
  return { api, people, conns, load };
}

export default function Connect() {
  const { api, people, conns, load } = useConnectData();
  const [place, setPlace] = useState("");
  const [chat, setChat] = useState(null);

  const request = async (id) => {
    try {
      await api("post", "/connections", { to_user_id: id, message: "Hi! Would love your tips." });
      toast.success("Request sent");
      load(place);
    } catch (err) { showError(err); }
  };
  const respond = async (c, accept) => {
    try {
      if (accept) await api("post", `/connections/${c.id}/accept`);
      else await api("delete", `/connections/${c.id}`);
      toast.success(accept ? "Connected!" : "Request declined");
      load(place);
    } catch (err) { showError(err); }
  };
  const search = (e) => { e.preventDefault(); load(place); };

  const incoming = conns.filter((c) => c.status === "pending" && !c.outgoing);
  const friends = conns.filter((c) => c.status === "accepted");

  return (
    <main className="heritage-bg min-h-screen" data-testid="connect-page">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-[1fr_340px] gap-8">
        <div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">Traveller connect</h1>
          <p className="text-slate-600 mt-2">Find people who've already been there and ask them anything.</p>
          <form onSubmit={search} className="mt-6 flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Search by place visited, e.g. Jaipur" className="w-full h-12 rounded-full border border-slate-200 bg-white pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-teal-600/40" data-testid="traveler-search-input" />
            </div>
            <button className="px-6 rounded-full bg-teal-700 text-white font-semibold hover:bg-teal-600" data-testid="traveler-search-button">Search</button>
          </form>
          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            {people.map((p) => <TravelerCard key={p.user_id} p={p} onConnect={request} onMessage={setChat} />)}
            {!people.length && <div className="text-slate-500 text-sm" data-testid="no-travelers">No travellers found for that place yet.</div>}
          </div>
        </div>
        <aside className="space-y-5">
          <RequestsPanel incoming={incoming} onRespond={respond} />
          <ConnectionsPanel friends={friends} onOpen={setChat} />
        </aside>
      </div>
      <ChatSheet person={chat} onClose={() => setChat(null)} />
    </main>
  );
}
