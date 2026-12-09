import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { create } from "zustand";
import { TEMPLATES, type Theme } from "./schema/theme";
import { lite } from "./prefs";
import { COMMON, SCENES, VERT, type SceneKind } from "./live-scenes";

/*
 * Living wallpapers: a WebGL scene drawn over a template's own picture (rain on Midnight City, northern lights on Study OS...).
 * The scene is keyed to the picture itself, so the theme file carries nothing new: your own picture, or a template picture
 * set to anything but Fill, simply stays still. Only big previews move (the page preview and View full size); the small
 * template cards never open a WebGL context. No WebGL or a shader error: the canvas is hidden and the picture stays. A lost context
 * (sleep, a driver reset, a screen change) hides it too, and the scene starts again on a fresh canvas a second later.
 */
const SCENE_OF: Record<string, SceneKind> = { "midnight-city": "midnight", "cloud-nine": "cloud", "lofi-room": "lofi", "ink-paper": "ink", "study-os": "dawn", "arena": "arena", "catppuccin-mocha": "mocha" };
const BY_PICTURE = new Map(TEMPLATES.flatMap((t) => {
  const a = t.assets.find((x) => x.id === t.displays[0].wallpaper.asset), k = SCENE_OF[t.metadata.id];
  return a && k ? [[a.sha256, k] as const] : [];
}));

/** The scene for this theme's wallpaper, if its picture is one of the templates' and it fills the screen. */
export function sceneOf(t: Theme): SceneKind | null {
  const w = t.displays[0].wallpaper, a = t.assets.find((x) => x.id === w.asset);
  return a && w.fit === "cover" ? BY_PICTURE.get(a.sha256) ?? null : null;
}

/** What each scene does, in a few words for the Motion switch. */
export const SCENE_WORDS: Record<SceneKind, string> = {
  midnight: "Rain falls and the neon signs flicker.",
  cloud: "Clouds drift, stars twinkle, and now and then a meteor.",
  lofi: "A breeze moves the plants and dust floats in the sunbeam.",
  ink: "Mist drifts through the valleys and birds cross the sky.",
  dawn: "Northern lights ripple over the lake.",
  arena: "A pulse runs across the arena floor in your accent colour.",
  mocha: "Stars twinkle, the lake ripples, and the cabin window flickers.",
};

/* ---------- the Motion switch: an app setting, not part of the theme ---------- */
const KEY = "live-wallpaper";
const readOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const useLive = create<{ on: boolean; set: (on: boolean) => void }>((set) => ({
  on: readOn(),
  set: (on) => { set({ on }); try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* blocked storage: it still applies now */ } },
}));

// battery saver isn't exposed to web pages; a laptop on battery under 20% is the closest sign there is
type Battery = { charging: boolean; level: number; addEventListener: (k: string, f: () => void) => void };
let low = false;
const lowListeners = new Set<() => void>();
const nav = typeof navigator === "object" ? (navigator as { getBattery?: () => Promise<Battery> }) : {};
nav.getBattery?.().then((b) => {
  const read = () => { low = !b.charging && b.level <= 0.2; lowListeners.forEach((f) => f()); };
  read();
  b.addEventListener("chargingchange", read);
  b.addEventListener("levelchange", read);
}).catch(() => {});

/** Why the scene is held still, in words, or "" when it may move. The order is the order a person would look for the cause. */
export function stillReason(s: { on: boolean; reduced: boolean; lite: boolean; low: boolean }) {
  if (!s.on) return "Motion is off.";
  if (s.reduced) return "Held still because your system is set to reduce motion.";
  if (s.lite) return "Held still because Light effects is on in Settings.";
  if (s.low) return "Held still while the battery is low.";
  return "";
}

// reduced motion and Light effects can change while the app runs: both are watched, not read once
function watch(f: () => void) {
  const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  if (mq?.addEventListener) mq.addEventListener("change", f); else mq?.addListener?.(f); // older WebViews only have addListener
  const mo = new MutationObserver(f);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-lite"] });
  lowListeners.add(f);
  return () => { if (mq?.removeEventListener) mq.removeEventListener("change", f); else mq?.removeListener?.(f); mo.disconnect(); lowListeners.delete(f); };
}
const snap = () => `${typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0}${lite() ? 1 : 0}${low ? 1 : 0}`;
/** "" when the scene may move, or why it is held still. */
export function useStillReason() {
  const on = useLive((s) => s.on), env = useSyncExternalStore(watch, snap, snap);
  return stillReason({ on, reduced: env[0] === "1", lite: env[1] === "1", low: env[2] === "1" });
}

/** Previews narrower than this are thumbnails: they stay still and never open a WebGL context (browsers allow about 16). */
export const MIN_WIDTH = 360;

const hueOf = (hex: string) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return 0.25;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  if (!d) return 0.25;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return ((h / 6) + 1) % 1;
};

/** Drawn as the preview's first layer, under the clock, the dock and the shell. */
export function LiveWall({ t, url }: { t: Theme; url: string | null }) {
  const kind = sceneOf(t), box = useRef<HTMLDivElement>(null), [big, setBig] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(([e]) => setBig(e.contentRect.width >= MIN_WIDTH));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const why = useStillReason(), base = `${kind} ${url}`;
  // the graphics chip resets after sleep, a driver update or a screen change, and takes the scene's context with it: start it
  // again on a fresh canvas once the chip is back. A few losses in a row means a driver that keeps failing: then it stays still
  // rather than loop. Only recent losses count, so an app left open for weeks still comes back after every sleep.
  const [lost, setLost] = useState({ of: "", n: 0, at: [] as number[] }), tries = lost.of === base ? lost.n : 0;
  const recent = lost.of === base ? lost.at : [];
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const again = () => {
    const at = [...recent.filter((x) => Date.now() - x < RESTART_WINDOW_MS), Date.now()];
    if (at.length > RESTARTS) return;
    // after sleep the window is often still hidden: wait until it shows, as a hidden scene would only build and sit there
    const start = () => (document.hidden ? document.addEventListener("visibilitychange", start, { once: true }) : setLost({ of: base, n: tries + 1, at }));
    clearTimeout(timer.current); timer.current = window.setTimeout(start, RESTART_MS);
  };
  return (
    <div ref={box} aria-hidden data-live={kind ?? undefined} className="pointer-events-none absolute inset-0" style={{ contain: "strict" }}>
      {kind && big && url && <Scene key={`${base} ${tries}`} kind={kind} url={url} hue={hueOf(t.designTokens.color.accent ?? "")} moving={!why} onLost={again} retry={tries > 0} />}
    </div>
  );
}

/*
 * A scene starts once the switch that brought it has painted and the new wallpaper has spread out (560 ms, preview-motion.ts).
 * A WebGL context and its shaders take 50 to 150 ms to make, and React runs effects before a click's first frame, so starting
 * at once held up every template switch and the first screen. The still picture shows meanwhile; the scene fades in over it.
 */
export const SCENE_START_MS = 600;
/** After a lost context: wait this long for the graphics chip to come back, then start again, at most this many times per wallpaper. */
export const RESTART_MS = 1000, RESTARTS = 3, RESTART_WINDOW_MS = 60_000;

function Scene({ kind, url, hue, moving, onLost, retry }: { kind: SceneKind; url: string; hue: number; moving: boolean; onLost: () => void; retry: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null), api = useRef<{ setMoving: (m: boolean) => void; setHue: (h: number) => void } | null>(null);
  const now = useRef({ hue, moving });
  now.current = { hue, moving }; // read when the scene starts, as either may change while it waits
  const lostRef = useRef(onLost); lostRef.current = onLost;
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    let ctl: ReturnType<typeof mount> | undefined;
    const wait = setTimeout(() => {
      ctl = mount(c, kind, url, now.current.hue, now.current.moving, () => lostRef.current());
      api.current = ctl;
      if (!ctl && retry) lostRef.current(); // a restart that found the chip not back yet tries again, within the same limit
    }, SCENE_START_MS);
    return () => {
      clearTimeout(wait);
      api.current = null;
      if (ctl) ctl.stop();
      // give the context back once the canvas is gone, also one that was lost (getContext hands back the one it made)
      if (ctl !== undefined) setTimeout(() => { if (!c.isConnected) c.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext(); });
    };
  }, [kind, url, retry]);
  useEffect(() => { api.current?.setMoving(moving); }, [moving]);
  useEffect(() => { api.current?.setHue(hue); }, [hue]);
  return <canvas ref={cv} className="absolute inset-0 size-full" style={{ opacity: 0, transition: "opacity 400ms ease-out" }} />;
}

/*
 * Shaders are built without waiting on them. Asking a driver whether a program linked blocks until it has, which froze the
 * page for up to 6 s on a first switch (docs/research/performance-audit.md in the crackedui repo). So the program is
 * started here, and mount() checks once a frame, through KHR_parallel_shader_compile, whether the driver has finished,
 * showing the still picture meanwhile. Without that extension it asks on the next frame, after the switch has painted.
 */
function startBuild(gl: WebGLRenderingContext, frag: string) {
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, COMMON + frag), p = gl.createProgram()!;
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  return { p, v, f };
}

/** Starts the scene on this canvas. Held still, the canvas fades out and the picture under it shows; a hidden window draws nothing. */
function mount(cv: HTMLCanvasElement, kind: SceneKind, url: string, hue: number, moving: boolean, lost: () => void) {
  const def = SCENES[kind];
  const gl = cv.getContext("webgl", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const par = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const b = startBuild(gl, def.frag);
  let loc: Record<string, WebGLUniformLocation | null> = {}, buf: WebGLBuffer | null = null, tex: WebGLTexture | null = null, pending = 0;
  let built = false, pictured = !def.tex, ready = false, imgW = 16, imgH = 9, raf = 0, last = 0, dead = false, u1 = 0;
  const t0 = performance.now();
  // the Study OS lake stays at night, under the northern lights; the arena follows the theme's accent
  const target = () => (kind === "dawn" ? 0.08 : kind === "arena" ? hue : 0);
  const draw = (t: number) => {
    if (!ready || dead) return;
    gl.uniform2f(loc.R, cv.width, cv.height); gl.uniform1f(loc.T, t);
    gl.uniform2f(loc.M, 0, 0); gl.uniform2f(loc.IR, imgW, imgH);
    gl.uniform1i(loc.I, 0); gl.uniform1f(loc.U1, u1); gl.uniform1f(loc.U2, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const show = () => { cv.style.opacity = moving && ready ? "1" : "0"; };
  const frame = (now: number) => {
    raf = 0;
    if (dead || !moving || document.hidden) return;
    if (now - last >= 33) { // 30 frames a second keeps the graphics card calm under the windows
      last = now;
      u1 += (target() - u1) * (kind === "arena" ? 1 : 0.2);
      draw((now - t0) / 1000 + 40);
    }
    raf = requestAnimationFrame(frame);
  };
  const go = () => { if (!raf && ready && moving && !dead && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
  const size = () => {
    const W = cv.clientWidth, H = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 1, (def.res ?? 1920) / Math.max(1, W));
    cv.width = Math.max(2, Math.round(W * k)); cv.height = Math.max(2, Math.round(H * k));
    gl.viewport(0, 0, cv.width, cv.height);
    draw((performance.now() - t0) / 1000 + 40);
  };
  const ro = new ResizeObserver(size);
  // anything going wrong hides the canvas (React owns it, so it is never removed by hand) and the still picture shows;
  // a lost context is reported, and LiveWall starts the scene again on a fresh canvas
  const fail = () => { stop(); cv.style.display = "none"; };
  const onLost = () => { fail(); lost(); }; // no preventDefault: this context is never restored, a fresh canvas takes over
  function stop() {
    if (dead) return;
    dead = true; cancelAnimationFrame(raf); raf = 0;
    ro.disconnect();
    document.removeEventListener("visibilitychange", go);
    cv.removeEventListener("webglcontextlost", onLost);
    cancelAnimationFrame(pending);
    gl!.deleteProgram(b.p); gl!.deleteShader(b.v); gl!.deleteShader(b.f); if (buf) gl!.deleteBuffer(buf); if (tex) gl!.deleteTexture(tex);
    // give the context back once the canvas is really gone (browsers cap how many stay alive); a remount of the same canvas reuses it
    setTimeout(() => { if (!cv.isConnected) gl!.getExtension("WEBGL_lose_context")?.loseContext(); });
  }
  if (def.tex) {
    const img = new Image();
    img.onload = () => {
      if (dead) return;
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); } catch { return fail(); } // a picture the GPU won't take
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      imgW = img.naturalWidth; imgH = img.naturalHeight; pictured = true;
      settle();
    };
    img.onerror = () => { if (!dead) fail(); };
    img.src = url;
  }
  // the program is in, and (for the painted scenes) so is the picture: draw, fade in, run
  function settle() { ready = built && pictured; if (ready) { size(); show(); go(); } }
  // once the driver is done: a refused shader leaves the still picture, a good one gets its buffer and uniforms
  const begin = () => {
    if (dead) return;
    if (!gl.getProgramParameter(b.p, gl.LINK_STATUS)) { console.warn("live wallpaper:", gl.getShaderInfoLog(b.f) || gl.getProgramInfoLog(b.p)); return fail(); }
    loc = Object.fromEntries(["R", "T", "M", "I", "IR", "U1", "U2"].map((n) => [n, gl.getUniformLocation(b.p, n)]));
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(b.p, "p");
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(b.p);
    built = true;
    settle();
  };
  const wait = () => {
    pending = 0;
    if (dead) return;
    if (!par || gl.getProgramParameter(b.p, par.COMPLETION_STATUS_KHR)) begin(); else pending = requestAnimationFrame(wait);
  };
  u1 = target();
  ro.observe(cv);
  document.addEventListener("visibilitychange", go);
  cv.addEventListener("webglcontextlost", onLost);
  pending = requestAnimationFrame(wait);
  return {
    stop,
    setMoving: (m: boolean) => { moving = m; show(); go(); },
    setHue: (h: number) => { hue = h; if (!moving) u1 = target(); }, // a moving scene picks it up on its next frame
  };
}
