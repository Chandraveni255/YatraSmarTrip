import { useCallback, useEffect, useState } from "react";
import { useApi } from "@/lib/api";

const RETRIES = 5;
const POLL_MS = 3000;

// Loads a trip, polls while the AI is generating, and retries short network failures.
export function useTrip(id) {
  const api = useApi();
  const [trip, setTrip] = useState(null);

  useEffect(() => {
    let timer;
    let stopped = false;
    const load = async (attempt = 0) => {
      let found = null;
      let notFound = false;
      try {
        found = await api("get", `/trips/${id}`);
      } catch (err) {
        notFound = err?.response?.status === 404;
      }
      if (stopped) return;
      if (!found && !notFound && attempt < RETRIES) {
        timer = setTimeout(() => load(attempt + 1), POLL_MS);
        return;
      }
      setTrip(found || { status: notFound ? "missing" : "error" });
      if (found?.status === "generating") timer = setTimeout(() => load(0), POLL_MS);
    };
    load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [id, api]);

  const saveRoad = useCallback(async (dayNum, ids, legs, polyline) => {
    try {
      setTrip(await api("put", `/trips/${id}/road`, { day: dayNum, ids, legs, polyline }));
    } catch (err) {
      if (err?.response?.status !== 409) console.warn("Could not save road route:", err?.message || err);
    }
  }, [api, id]);

  return { trip, setTrip, saveRoad };
}

// Loads the traveller tips for a place; ignores late replies for a previous place.
export function useTips(place) {
  const api = useApi();
  const [tips, setTips] = useState([]);

  useEffect(() => {
    if (!place) return undefined;
    let active = true;
    setTips([]);
    api("get", "/tips", null, { place })
      .then((list) => { if (active) setTips(list); })
      .catch((err) => console.warn("Could not load tips:", err?.message || err));
    return () => { active = false; };
  }, [place, api]);

  return [tips, setTips];
}
