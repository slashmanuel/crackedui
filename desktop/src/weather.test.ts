import { afterEach, describe, expect, it, vi } from "vitest";
import { findCity, forecast, sky, toF, useWeather } from "./weather";

const reply = (body: unknown, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response);
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); useWeather.setState({ place: null, weather: null, error: "", loading: false }); });

const BERLIN = { name: "Berlin", country: "Germany", latitude: 52.52, longitude: 13.41 };
const FORECAST = { current: { temperature_2m: 7.1, weather_code: 61, is_day: 1 }, daily: { time: ["2026-12-08", "2026-12-09"], weather_code: [61, 0], temperature_2m_max: [7.2, 9], temperature_2m_min: [0.4, 1] } };

describe("weather", () => {
  it("finds a city by name, sending only the name, and keeps only the fields it needs", async () => {
    const f = reply({ results: [{ ...BERLIN, id: 1, population: 3_000_000, timezone: "Europe/Berlin" }] });
    vi.stubGlobal("fetch", f);
    expect(await findCity("  Berlin ")).toEqual([BERLIN]);
    expect(String((f.mock.calls[0] as unknown[])[0])).toBe("https://geocoding-api.open-meteo.com/v1/search?name=Berlin&count=5&language=en&format=json");
    expect(await findCity("B")).toEqual([]); // one letter: no call at all
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("reads now and the next days, and refuses an answer in the wrong shape", async () => {
    vi.stubGlobal("fetch", reply(FORECAST));
    const w = await forecast(BERLIN);
    expect(w.now).toEqual({ temp: 7.1, code: 61, day: true });
    expect(w.days[1]).toEqual({ date: "2026-12-09", code: 0, high: 9, low: 1 });
    vi.stubGlobal("fetch", reply({ current: { temperature_2m: "hot" } }));
    await expect(forecast(BERLIN)).rejects.toThrow();
  });

  it("names the sky for every WMO code group, and converts to °F", () => {
    expect([0, 2, 3, 45, 53, 63, 81, 73, 86, 95].map((c) => sky(c).sky)).toEqual(["clear", "partly", "cloudy", "fog", "drizzle", "rain", "rain", "snow", "snow", "storm"]);
    expect(toF(0)).toBe(32);
    expect(toF(100)).toBe(212);
  });

  it("keeps the city on this computer, keeps the last forecast when the service is down, and doesn't ask again within half an hour", async () => {
    vi.stubGlobal("fetch", reply(FORECAST));
    useWeather.getState().setPlace(BERLIN);
    await vi.waitFor(() => expect(useWeather.getState().weather?.now.temp).toBe(7.1));
    expect(JSON.parse(localStorage.getItem("weather-place")!)).toEqual(BERLIN);
    const down = reply({}, false);
    vi.stubGlobal("fetch", down);
    await useWeather.getState().refresh();
    expect(down).not.toHaveBeenCalled(); // still fresh
    await useWeather.getState().refresh(true);
    expect(useWeather.getState().error).toBe("Can't reach the weather service right now.");
    expect(useWeather.getState().weather?.now.temp).toBe(7.1);
  });

  it("a city picked while another is still loading gets its own forecast, and nothing stays stuck loading", async () => {
    let first!: (r: Response) => void;
    const ROME = { name: "Rome", country: "Italy", latitude: 41.9, longitude: 12.5 };
    vi.stubGlobal("fetch", vi.fn((url: string) => String(url).includes("latitude=52.520")
      ? new Promise<Response>((r) => { first = r; })
      : Promise.resolve({ ok: true, status: 200, json: async () => ({ ...FORECAST, current: { ...FORECAST.current, temperature_2m: 15 } }) } as Response)));
    useWeather.getState().setPlace(BERLIN);
    useWeather.getState().setPlace(ROME);
    await vi.waitFor(() => expect(useWeather.getState().weather?.now.temp).toBe(15));
    first({ ok: true, status: 200, json: async () => FORECAST } as Response); // Berlin's late answer is dropped
    await new Promise((r) => setTimeout(r, 0));
    expect(useWeather.getState()).toMatchObject({ loading: false, place: ROME });
    expect(useWeather.getState().weather?.now.temp).toBe(15);
  });
});

describe("two windows of the app", () => {
  it("a city changed in the main window reaches the desk window's weather, so it never fetches the old one", () => {
    const venice = { name: "Venice", country: "Italy", latitude: 45.44, longitude: 12.33 };
    localStorage.setItem("weather-place", JSON.stringify(venice));
    localStorage.removeItem("weather-last");
    window.dispatchEvent(new StorageEvent("storage", { key: "weather-place" })); // what another window's write fires here
    expect(useWeather.getState().place).toEqual(venice);
    expect(useWeather.getState().weather).toBeNull();
  });
});
