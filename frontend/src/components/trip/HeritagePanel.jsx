import { Landmark, PartyPopper, Soup, Palette, HandHeart, Languages, Lightbulb } from "lucide-react";

const Block = ({ icon: Icon, title, items, id }) =>
  items?.length ? (
    <div className="bg-white rounded-3xl border border-slate-200 p-5" data-testid={`heritage-${id}`}>
      <h3 className="font-semibold text-lg flex items-center gap-2"><Icon size={18} className="text-amber-600" />{title}</h3>
      <ul className="mt-3 space-y-2">
        {items.map((t) => <li key={t} className="text-sm text-slate-700 leading-relaxed pl-3 border-l-2 border-amber-200">{t}</li>)}
      </ul>
    </div>
  ) : null;

export default function HeritagePanel({ plan }) {
  const c = plan.culture || {};
  return (
    <div className="space-y-5" data-testid="heritage-panel">
      <div className="rounded-3xl bg-slate-900 text-white p-6 sm:p-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">The story of {plan.destination}</span>
        <p className="mt-3 text-base sm:text-lg leading-relaxed text-white/90 max-w-4xl">{c.history}</p>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        <Block icon={Landmark} title="Heritage sites" items={c.heritage_sites} id="sites" />
        <Block icon={HandHeart} title="Traditions" items={c.traditions} id="traditions" />
        <Block icon={PartyPopper} title="Festivals" items={c.festivals} id="festivals" />
        <Block icon={Soup} title="Local cuisine" items={c.cuisine} id="cuisine" />
        <Block icon={Palette} title="Arts & crafts" items={c.crafts} id="crafts" />
        <Block icon={HandHeart} title="Etiquette" items={c.etiquette} id="etiquette" />
        <Block icon={Languages} title="Local phrases" items={c.language_tips} id="language" />
        <Block icon={Lightbulb} title="Smart tips" items={plan.tips} id="tips" />
      </div>
    </div>
  );
}
