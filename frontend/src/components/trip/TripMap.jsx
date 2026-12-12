import { useState } from "react";
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
import { useRoadRoute } from "./useRoadRoute";

const KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

const RoadRoute = (props) => {
  useRoadRoute(props);
  return null;
};

const StopMarker = ({ a, index }) => (
  <AdvancedMarker position={{ lat: a.lat, lng: a.lng }} title={a.name}>
    <div className={`w-8 h-8 rounded-full text-white text-xs font-bold grid place-items-center border-2 border-white shadow ${a.is_closed ? "bg-red-500" : "bg-blue-600"}`}>{index + 1}</div>
  </AdvancedMarker>
);

const legLabel = (a) => `${a.road_exact ? "" : "≈"}${a.distance_km} km · ${a.travel_min} min`;
const totalLabel = (day) => (day.road_exact ? `${day.total_distance_km} km by road` : `≈${day.total_distance_km} km`);

const LiveMap = ({ day, center, onRoad, onFail }) => (
  <APIProvider apiKey={KEY}>
    <Map key={day.day} defaultCenter={center} defaultZoom={12} mapId="DEMO_MAP_ID" gestureHandling="greedy" disableDefaultUI zoomControl>
      <AdvancedMarker position={center} title="City centre"><div className="w-5 h-5 rounded-full bg-slate-900 border-[3px] border-white shadow" /></AdvancedMarker>
      {day.attractions.map((a, i) => <StopMarker key={a.id} a={a} index={i} />)}
      <RoadRoute day={day} center={center} onRoad={(ids, legs, poly) => onRoad(day.day, ids, legs, poly)} onFail={onFail} />
    </Map>
  </APIProvider>
);

export default function TripMap({ day, center, onRoad }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden" data-testid="trip-map">
      <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2">
        <h3 className="font-semibold text-lg">Day {day.day} route</h3>
        <span className="route-blue text-sm font-semibold" data-testid="map-route-distance">{totalLabel(day)}</span>
      </div>
      <div className="h-[340px]">
        {KEY ? <LiveMap day={day} center={center} onRoad={onRoad} onFail={() => setFailed(true)} /> : (
          <div className="h-full grid place-items-center text-sm text-slate-500 bg-stone-50" data-testid="map-missing-key">Add a Google Maps key to see the live route map.</div>
        )}
      </div>
      {failed && !day.road_exact && (
        <p className="px-5 pt-3 text-xs text-amber-700" data-testid="road-route-unavailable">Road routing isn't available for this key (enable "Routes API" in Google Cloud). Showing estimated distances.</p>
      )}
      <ol className="px-5 py-4 space-y-1.5 text-sm border-t border-slate-100 mt-2">
        {day.attractions.map((a, i) => (
          <li key={a.id} className="flex justify-between gap-2">
            <span className="truncate">{i + 1}. {a.name}</span>
            <span className="route-blue font-semibold shrink-0">{legLabel(a)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
