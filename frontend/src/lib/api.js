import { useCallback } from "react";
import axios from "axios";
import { useAuth } from "@clerk/react";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

export const errMsg = (e) => {
  const d = e?.response?.data?.detail;
  if (Array.isArray(d)) return d.map((x) => `${x.loc?.slice(-1)[0] || "field"}: ${x.msg}`).join(", ");
  return typeof d === "string" ? d : "Something went wrong, please try again";
};

export const fmtDate = (iso, opts = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", opts);

export const localISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

export function useApi() {
  const { getToken } = useAuth();
  return useCallback(
    async (method, path, data, params) => {
      const token = await getToken();
      const res = await axios({ method, url: `${API}${path}`, data, params, headers: { Authorization: `Bearer ${token}` } });
      return res.data;
    },
    [getToken]
  );
}

const WEATHER = {
  0: ["Clear sky", "sun"], 1: ["Mainly clear", "sun"], 2: ["Partly cloudy", "cloud-sun"], 3: ["Overcast", "cloud"],
  45: ["Foggy", "fog"], 48: ["Foggy", "fog"], 51: ["Light drizzle", "drizzle"], 53: ["Drizzle", "drizzle"], 55: ["Heavy drizzle", "drizzle"],
  61: ["Light rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"], 71: ["Light snow", "snow"], 73: ["Snow", "snow"],
  75: ["Heavy snow", "snow"], 80: ["Rain showers", "rain"], 81: ["Rain showers", "rain"], 82: ["Violent showers", "rain"],
  95: ["Thunderstorm", "storm"], 96: ["Thunderstorm", "storm"], 99: ["Thunderstorm", "storm"],
};
export const weatherInfo = (code) => WEATHER[code] || ["Mixed", "cloud"];

export const weatherTip = (w) => {
  if (!w) return "";
  if (w.rain >= 60) return "Carry an umbrella — plan indoor sights for the afternoon.";
  if (w.max >= 35) return "Hot day — start early, keep water, rest at noon.";
  if (w.min <= 8) return "Chilly — pack warm layers for mornings.";
  return "Pleasant day for exploring on foot.";
};
