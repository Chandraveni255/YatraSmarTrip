import { useEffect, useRef } from "react";
import { useMap, useMapsLibrary } from "@vis.gl/react-google-maps";

const BLUE = { strokeColor: "#2563EB", strokeWeight: 5, strokeOpacity: 0.9 };

const toPoint = (a) => ({ lat: a.lat, lng: a.lng });

function drawLine(map, path) {
  const g = window.google.maps;
  const line = new g.Polyline({ ...BLUE, path, map });
  const bounds = new g.LatLngBounds();
  path.forEach((p) => bounds.extend(p));
  map.fitBounds(bounds, 60);
  return line;
}

async function fetchRoadRoute(routes, geometry, origin, stops) {
  const { routes: found } = await routes.Route.computeRoutes({
    origin,
    destination: stops[stops.length - 1],
    intermediates: stops.slice(0, -1).map((location) => ({ location })),
    travelMode: "DRIVING",
    fields: ["path", "legs", "distanceMeters", "durationMillis"],
  });
  const r = found?.[0];
  if (!r?.legs?.length) throw new Error("No road route found");
  const g = window.google.maps;
  return {
    legs: r.legs.map((l) => ({ km: (l.distanceMeters || 0) / 1000, min: (l.durationMillis || 0) / 60000 })),
    polyline: geometry.encoding.encodePath(r.path.map((p) => new g.LatLng(p.lat, p.lng))),
  };
}

// Draws the day's route in blue; fetches the real road route once per set of stops and reports it via onRoad.
export function useRoadRoute({ day, center, onRoad, onFail }) {
  const map = useMap();
  const routes = useMapsLibrary("routes");
  const geometry = useMapsLibrary("geometry");
  const asked = useRef("");
  const latest = useRef({ day, center, onRoad, onFail });
  latest.current = { day, center, onRoad, onFail };

  const ids = day.attractions.map((a) => a.id).join(",");
  const sig = `${day.day}:${ids}`;
  const { road_exact: exact, route_polyline: polyline } = day;
  const { lat, lng } = center;

  useEffect(() => {
    const cur = latest.current;
    const atts = cur.day.attractions;
    if (!map || !atts.length) return undefined;
    if (exact && polyline) {
      asked.current = "";
      if (!geometry) return undefined;
      const line = drawLine(map, geometry.encoding.decodePath(polyline));
      return () => line.setMap(null);
    }
    const origin = { lat, lng };
    const stops = atts.map(toPoint);
    const line = drawLine(map, [origin, ...stops]);
    if (routes && geometry && asked.current !== sig) {
      asked.current = sig;
      const stopIds = atts.map((a) => a.id);
      fetchRoadRoute(routes, geometry, origin, stops)
        .then(({ legs, polyline: encoded }) => latest.current.onRoad(stopIds, legs, encoded))
        .catch((err) => {
          console.warn("Road route unavailable:", err?.message || err);
          latest.current.onFail();
        });
    }
    return () => line.setMap(null);
  }, [map, routes, geometry, sig, exact, polyline, lat, lng]);
}
