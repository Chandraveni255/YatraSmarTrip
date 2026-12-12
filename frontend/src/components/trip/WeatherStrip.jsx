import { useEffect, useState } from "react";
import { Sun, Cloud, CloudSun, CloudRain, CloudDrizzle, CloudSnow, CloudFog, CloudLightning, Droplets, Thermometer } from "lucide-react";
import { useApi, weatherInfo, weatherTip, fmtDate } from "@/lib/api";

const ICONS = { sun: Sun, cloud: Cloud, "cloud-sun": CloudSun, rain: CloudRain, drizzle: CloudDrizzle, snow: CloudSnow, fog: CloudFog, storm: CloudLightning };

export default function WeatherStrip({ trip }) {
  const api = useApi();
  const [w, setW] = useState(null);
  const { lat, lng } = trip.plan.center;

  useEffect(() => {
    api("get", "/weather", null, { lat, lng, start: trip.start_date, end: trip.end_date }).then(setW).catch(() => setW({ error: true }));
  }, [api, lat, lng, trip.start_date, trip.end_date]);

  if (!w) return <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" data-testid="weather-loading" />;
  if (w.error) return <div className="rounded-2xl bg-white border p-4 text-sm text-slate-500" data-testid="weather-error">Weather is unavailable right now.</div>;
  const cur = w.current;
  const [curLabel, curIcon] = weatherInfo(cur?.weather_code);
  const CurIcon = ICONS[curIcon];

  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row gap-4" data-testid="weather-strip">
      {cur && (
        <div className="md:w-56 shrink-0 rounded-2xl bg-gradient-to-br from-sky-50 to-amber-50 p-4" data-testid="weather-current">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Right now</div>
          <div className="flex items-center gap-3 mt-2"><CurIcon className="text-amber-500" size={34} /><span className="text-3xl font-display font-bold">{Math.round(cur.temperature_2m)}°</span></div>
          <div className="text-sm text-slate-600 mt-1">{curLabel} · <Droplets size={12} className="inline" /> {cur.relative_humidity_2m}%</div>
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin">
          {w.days.map((d) => {
            const [label, ic] = weatherInfo(d.code);
            const Icon = ICONS[ic];
            return (
              <div key={d.date} className="shrink-0 w-40 rounded-2xl border border-slate-100 bg-stone-50 p-3" data-testid={`weather-day-${d.date}`}>
                <div className="text-xs text-slate-500">{fmtDate(d.date)}</div>
                <div className="flex items-center gap-2 mt-1.5"><Icon size={22} className="text-amber-500" /><span className="font-semibold">{Math.round(d.max)}° / {Math.round(d.min)}°</span></div>
                <div className="text-xs text-slate-600 mt-1">{label} · {d.rain ?? 0}% rain</div>
                <div className="text-[11px] text-teal-800 mt-1.5 leading-snug">{weatherTip(d)}</div>
              </div>
            );
          })}
          {!w.days.length && <div className="text-sm text-slate-500 p-3 flex items-center gap-2"><Thermometer size={16} />Forecast for your dates isn't out yet.</div>}
        </div>
        {w.note && <p className="text-xs text-slate-500 mt-2" data-testid="weather-note">{w.note}</p>}
      </div>
    </div>
  );
}
