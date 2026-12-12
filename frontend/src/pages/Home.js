import { useState } from "react";
import { Route, CloudSun, Landmark, Users } from "lucide-react";
import PlannerForm from "@/components/PlannerForm";

const HERO = "https://images.unsplash.com/photo-1706961121783-4ae6c933983a?crop=entropy&cs=srgb&fm=jpg&q=80&w=1800";
const POPULAR = [
  { name: "Jaipur", img: "https://images.unsplash.com/photo-1477587458883-47145ed94245?w=600&q=70" },
  { name: "Agra", img: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=600&q=70" },
  { name: "Kerala", img: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?w=600&q=70" },
  { name: "Varanasi", img: "https://images.unsplash.com/photo-1561361513-2d000a50f0dc?w=600&q=70" },
  { name: "Hampi", img: "https://images.unsplash.com/photo-1616606484004-5ef3cc46e39d?w=600&q=70" },
  { name: "Goa", img: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=600&q=70" },
];
const FEATURES = [
  { icon: Route, title: "Smart routing", text: "Within budget? We order by shortest distance. Tight budget? Cheapest entry first." },
  { icon: CloudSun, title: "Live weather", text: "Day-by-day forecast for your dates with practical tips." },
  { icon: Landmark, title: "Culture & heritage", text: "History, festivals, crafts, etiquette and local phrases." },
  { icon: Users, title: "Traveller connect", text: "Meet people who've been there and swap real tips." },
];

export default function Home() {
  const [destination, setDestination] = useState("");
  return (
    <main className="heritage-bg" data-testid="home-page">
      <section className="relative">
        <div className="absolute inset-0 h-[560px] lg:h-[620px]">
          <img src={HERO} alt="Indian heritage palace" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-900/60 to-slate-900/20" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-14 lg:pt-20 pb-10 grid lg:grid-cols-[1fr_1.05fr] gap-10 items-start">
          <div className="text-white fade-up pt-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-200 bg-amber-500/20 px-3 py-1 rounded-full">Your local friend for every trip</span>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05]">Plan trips the way<br />a local would.</h1>
            <p className="mt-5 text-base md:text-lg text-white/85 max-w-md">Tell us where, your budget and dates. Get a day-wise plan with famous sights, entry fees, real distances, food stops and the weather.</p>
          </div>
          <div className="fade-up" style={{ animationDelay: ".15s" }}><PlannerForm destination={destination} setDestination={setDestination} /></div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-8">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Popular in India</h2>
        <p className="text-slate-600 mt-1 text-sm">Tap to fill the planner</p>
        <div className="mt-5 flex gap-4 overflow-x-auto pb-3 scrollbar-thin">
          {POPULAR.map((p) => (
            <button key={p.name} onClick={() => { setDestination(p.name); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              className="group relative shrink-0 w-44 h-56 rounded-2xl overflow-hidden text-left" data-testid={`popular-${p.name.toLowerCase()}`}>
              <img src={p.img} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <span className="absolute bottom-3 left-3 text-white font-display font-semibold text-lg">{p.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {FEATURES.map((f, i) => (
          <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 hover:shadow-md transition-shadow fade-up" style={{ animationDelay: `${i * 0.08}s` }}>
            <f.icon className="text-teal-700" />
            <h3 className="mt-4 font-semibold text-lg">{f.title}</h3>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
