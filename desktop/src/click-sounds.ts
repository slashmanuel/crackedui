import { create } from "zustand";

/*
 * Soft click sounds for the app's own controls: a warm "tock" when a button goes down, a light tick for a choice,
 * and a two-note blip when a switch or checkbox turns on or off. Made with Web Audio in the app, so there are no
 * sound files, nothing is downloaded, and nothing plays unless someone presses something.
 * One listener on the document hears every control, so no component needs to know about it.
 * The sound starts on pointerdown, the same moment the press shows, so the two arrive together.
 */
export type Click = "press" | "tick" | "on" | "off";
const KEY = "crackedui.clicks";
const LOUDEST = 0.05; // peak gain: quiet under music or a call

const read = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const useClicks = create<{ on: boolean; set: (on: boolean) => void }>((set) => ({
  on: read(),
  set: (on) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* blocked storage: kept for this visit */ } set({ on }); },
}));

let ctx: AudioContext | null = null, noise: AudioBuffer | null = null, broken = false;
function audio() {
  const AC = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!AC || broken) return null;
  try { ctx ??= new AC(); } catch { broken = true; return null; } // audio blocked on this computer: stay quiet, once
  return ctx;
}
/** 60 ms of soft noise, made once: the "texture" under each tap. */
function texture(c: BaseAudioContext) {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  noise = c.createBuffer(1, Math.round(c.sampleRate * 0.06), c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  return noise;
}

/** A gain that rises in 2 ms and fades out over `len` seconds, so no tap clicks harshly at its edges. */
function envelope(c: BaseAudioContext, at: number, peak: number, len: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(Math.min(peak, LOUDEST), at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  g.connect(c.destination);
  return g;
}
function tone(c: BaseAudioContext, at: number, from: number, to: number, peak: number, len: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + len);
  o.connect(envelope(c, at, peak, len));
  o.start(at); o.stop(at + len + 0.01);
}
function grain(c: BaseAudioContext, at: number, hz: number, peak: number, len: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter();
  s.buffer = texture(c); f.type = "bandpass"; f.frequency.value = hz; f.Q.value = 0.9;
  s.connect(f); f.connect(envelope(c, at, peak, len));
  s.start(at); s.stop(at + len + 0.01);
}

/** `into` renders to another context (a recording) and skips the on/off and hidden-window checks. */
function play(kind: Click, into?: BaseAudioContext) {
  if (!into && (!useClicks.getState().on || document.hidden)) return;
  const c = into ?? audio();
  if (!c) return;
  if (c instanceof AudioContext && c.state === "suspended") { void c.resume().then(() => sound(kind, c), () => {}); return; } // the first tap after opening
  sound(kind, c);
}
function sound(kind: Click, c: BaseAudioContext) {
  const t = c.currentTime + 0.005;
  if (kind === "press") { tone(c, t, 150, 95, 0.035, 0.05); grain(c, t, 1800, 0.03, 0.025); }
  else if (kind === "tick") { tone(c, t, 1100, 820, 0.018, 0.03); grain(c, t, 3800, 0.015, 0.015); }
  else { const [a, b] = kind === "on" ? [520, 780] : [780, 520]; tone(c, t, a, a, 0.022, 0.07, "triangle"); tone(c, t + 0.06, b, b, 0.022, 0.09, "triangle"); }
}
/** The one place sounds go out, so tests can listen in. */
export const clicks = { play };

const off = (el: Element) => el.matches(":disabled, [aria-disabled='true']");
/** Plays on or off once the control's aria-checked really changes, however late (a view transition), and nothing if it doesn't. */
function whenFlipped(el: Element) {
  const was = el.getAttribute("aria-checked");
  const seen = new MutationObserver(() => {
    const now = el.getAttribute("aria-checked");
    if (now === was) return;
    seen.disconnect(); clearTimeout(give);
    clicks.play(now === "true" ? "on" : "off");
  });
  seen.observe(el, { attributes: true, attributeFilter: ["aria-checked"] });
  const give = setTimeout(() => seen.disconnect(), 1000);
}
/** Start listening. Returns the function that stops it. */
export function installClicks() {
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const el = e.target.closest("button, [role='button'], a[href], summary, [role='tab'], [role='menuitem'], [role='option']");
    if (!el || off(el) || el.matches("[role='switch'], [role='radio'], [role='checkbox']")) return; // those speak when they change
    clicks.play(el.matches("[role='tab'], [role='option'], [role='menuitem']") ? "tick" : "press");
  };
  let keyAt = -1e9; // Enter or Space on a control: its click comes with detail 0 and no pointerdown before it
  const key = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") keyAt = performance.now(); };
  const click = (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const el = e.target.closest("button, [role='button'], [role='switch'], [role='radio'], [role='checkbox']");
    if (!el || off(el) || el instanceof HTMLInputElement) return; // inputs speak on change
    if (el.matches("[role='switch'], [role='checkbox']")) { whenFlipped(el); return; }
    if (el.matches("[role='radio']")) { clicks.play("tick"); return; }
    if (e.detail === 0 && performance.now() - keyAt < 500) { keyAt = -1e9; clicks.play("press"); } // one key, one tap; a script's .click() stays quiet
  };
  const change = (e: Event) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && el.type === "checkbox") clicks.play(el.checked ? "on" : "off");
    else if ((el instanceof HTMLInputElement && el.type === "radio") || el instanceof HTMLSelectElement) clicks.play("tick");
  };
  document.addEventListener("keydown", key, true);
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("click", click, true);
  document.addEventListener("change", change, true);
  return () => {
    document.removeEventListener("keydown", key, true);
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("change", change, true);
  };
}
