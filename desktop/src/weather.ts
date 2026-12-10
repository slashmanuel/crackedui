import "./zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";
import { create } from "zustand";

/*
 * Live weather from Open-Meteo (open-meteo.com): free, no account, no key. Two calls leave this computer: the city name
 * you type, to find it, and that city's coordinates, to get its forecast. The city is kept here only, never written into
 * a theme file, so sharing a theme never shares where you live.
 * Open-Meteo's free service is for non-commercial use (open-meteo.com/en/terms); a paid CrackedUI needs their commercial plan.
 */
const Place = z.object({ name: z.string().min(1).max(80), country: z.string().max(80).optional(), region: z.string().max(80).optional(), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });
export type Place = z.infer<typeof Place>;
const Found = z.object({ results: z.array(Place.omit({ region: true }).extend({ admin1: z.string().max(80).optional() }).passthrough()).optional() });
const Forecast = z.object({
  current: z.object({ temperature_2m: z.number(), weather_code: z.number(), is_day: z.number() }),
  daily: z.object({ time: z.array(z.string()), weather_code: z.array(z.number()), temperature_2m_max: z.array(z.number()), temperature_2m_min: z.array(z.number()) }),
});
export type Weather = { now: { temp: number; code: number; day: boolean }; days: { date: string; code: number; high: number; low: number }[]; at: number };

const get = async (url: string, signal?: AbortSignal) => {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10_000); // a hung request must not leave the widget waiting forever
  signal?.addEventListener("abort", () => stop.abort());
  const r = await fetch(url, { signal: stop.signal }).finally(() => clearTimeout(timer));
  if (!r.ok) throw new Error(`the weather service answered ${r.status}`);
  return r.json() as Promise<unknown>;
};

/** Up to 5 places matching what was typed. Fewer than 2 letters finds nothing, as the service itself does. */
export async function findCity(q: string, signal?: AbortSignal): Promise<Place[]> {
  const name = q.trim().slice(0, 80);
  if (name.length < 2) return [];
  const r = Found.parse(await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=en&format=json`, signal));
  return (r.results ?? []).map(({ name, country, admin1, latitude, longitude }) => ({ name, country, region: admin1, latitude, longitude }));
}

/** Now and the next 4 days, in °C. The widget converts to °F itself, so one answer serves both. */
export async function forecast(p: Place, signal?: AbortSignal): Promise<Weather> {
  const q = `latitude=${p.latitude.toFixed(3)}&longitude=${p.longitude.toFixed(3)}&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4`;
  const r = Forecast.parse(await get(`https://api.open-meteo.com/v1/forecast?${q}`, signal));
  const d = r.daily;
  return {
    now: { temp: r.current.temperature_2m, code: r.current.weather_code, day: r.current.is_day === 1 },
    days: d.time.map((date, i) => ({ date, code: d.weather_code[i], high: d.temperature_2m_max[i], low: d.temperature_2m_min[i] })),
    at: Date.now(),
  };
}

export type Sky = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";
/** The sky for a WMO weather code, as Open-Meteo reports it, in a few words. */
export function sky(code: number): { sky: Sky; label: string } {
  if (code === 0) return { sky: "clear", label: "Clear" };
  if (code <= 2) return { sky: "partly", label: "Partly cloudy" };
  if (code === 3) return { sky: "cloudy", label: "Cloudy" };
  if (code === 45 || code === 48) return { sky: "fog", label: "Fog" };
  if (code >= 51 && code <= 57) return { sky: "drizzle", label: "Drizzle" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { sky: "rain", label: "Rain" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { sky: "snow", label: "Snow" };
  if (code >= 95) return { sky: "storm", label: "Thunderstorm" };
  return { sky: "cloudy", label: "Cloudy" };
}
export const toF = (c: number) => (c * 9) / 5 + 32;

/* ---------- the city you chose and its last forecast, kept on this computer ---------- */
const PLACE = "weather-place", LAST = "weather-last", FRESH = 30 * 60_000; // a forecast is good for half an hour
const read = <T,>(key: string, schema: z.ZodType<T>): T | null => { try { const v = localStorage.getItem(key); return v ? schema.parse(JSON.parse(v)) : null; } catch { return null; } };
const keep = (key: string, v: unknown) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* blocked storage: works until the app closes */ } };
let asked = 0; // which request is the latest: an answer to an older one is dropped
const Last = z.object({ now: z.object({ temp: z.number(), code: z.number(), day: z.boolean() }), days: z.array(z.object({ date: z.string(), code: z.number(), high: z.number(), low: z.number() })), at: z.number() });

type State = { place: Place | null; weather: Weather | null; error: string; loading: boolean; setPlace: (p: Place | null) => void; refresh: (force?: boolean) => Promise<void> };
export const useWeather = create<State>((set, get) => ({
  place: read(PLACE, Place),
  weather: read(LAST, Last),
  error: "",
  loading: false,
  setPlace: (place) => { keep(PLACE, place); keep(LAST, null); set({ place, weather: null, error: "" }); if (place) void get().refresh(true); },
  refresh: async (force = false) => {
    const { place, weather, loading } = get();
    if (!place || (!force && (loading || (weather && Date.now() - weather.at < FRESH)))) return;
    const mine = ++asked;
    set({ loading: true });
    try {
      const w = await forecast(place);
      if (mine !== asked) return; // a newer request (another city, or a forced update) took over
      keep(LAST, w);
      set({ weather: w, error: "", loading: false });
    } catch {
      if (mine === asked) set({ error: "Can't reach the weather service right now.", loading: false }); // the last forecast stays on screen
    }
  },
}));

// another window of the app (the desk on the real screen, src/part-windows.tsx) changed the city or saved a forecast: this one
// follows, so it never fetches a city you left and overwrites the forecast with it
if (typeof window !== "undefined") addEventListener("storage", (e) => {
  if (e.key === PLACE || e.key === LAST || e.key === null) useWeather.setState({ place: read(PLACE, Place), weather: read(LAST, Last) });
});
