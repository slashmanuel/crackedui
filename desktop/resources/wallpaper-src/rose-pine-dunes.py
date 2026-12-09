"""Rosé Pine Dunes wallpaper: sand dunes at dusk under a low rose sun, in the Rosé Pine palette (MIT, rosepinetheme.com).

One focal point, the sun, sitting low behind the far dune. Flat layered dunes, each lit a little from the sun's side,
with wind ripples drawn as fine contour lines. Thin cloud lines near the horizon. The top third stays empty on purpose:
that is where the Edge shell's dashboard drops down and where widgets sit.
Drawn on 1920x1080, rendered at 2x by render.sh. Seeded, so the same picture comes out every time.
"""
import math
import random

W, H = 1920, 1080
SUN = (1236, 660, 112)           # x, y, radius
rnd = random.Random(11)
out = []
add = out.append

P = dict(base="#191724", surface="#1f1d2e", overlay="#26233a", muted="#6e6a86", subtle="#908caa", text="#e0def4",
         love="#eb6f92", gold="#f6c177", rose="#ebbcba", pine="#31748f", foam="#9ccfd8", iris="#c4a7e7")


def mix(a, b, t):
    """Blend two hex colours, t=0 gives a, t=1 gives b."""
    ca = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    cb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(ca, cb))


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def poly(pts):
    return "M" + " L".join(f"{f(x)} {f(y)}" for x, y in pts)


def smooth(pts):
    d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        d += (f" C{f(p1[0] + (p2[0] - p0[0]) / 6)} {f(p1[1] + (p2[1] - p0[1]) / 6)}"
              f" {f(p2[0] - (p3[0] - p1[0]) / 6)} {f(p2[1] - (p3[1] - p1[1]) / 6)} {f(p2[0])} {f(p2[1])}")
    return d


def dune(base, amp, seed, step=12):
    """A dune line: knife-edge crests and rounded troughs, the way wind piles sand. Returns the line and its crest tips."""
    r = random.Random(seed)
    ph, ph2 = r.uniform(0, math.tau), r.uniform(0, math.tau)
    fr, fr2 = r.uniform(.0030, .0042), r.uniform(.0011, .0016)
    pts = []
    for x in range(-80, W + 160, step):
        warp = 1.1 * math.sin(x * fr2 * 1.9 + ph2 * 1.3)      # uneven spacing, and one side of each dune longer than the other
        tip = 1 - abs(math.sin(x * fr + ph + warp)) ** .55   # 1 at a crest, sharp; 0 in a trough, round
        swell = .5 + .5 * math.sin(x * fr2 + ph2)           # some crests stand taller than others
        pts.append((x, base - amp * tip * (.45 + .55 * swell)))
    tips = [pts[k] for k in range(1, len(pts) - 1) if pts[k][1] < pts[k - 1][1] and pts[k][1] <= pts[k + 1][1]]
    return pts, tips


# ---------------------------------------------------------------- layers, far to near: colour, base line, height
LAYERS = [
    (mix(mix(P["iris"], P["rose"], .45), P["overlay"], .38), 700, 64, 4),
    (mix(mix(P["iris"], P["love"], .15), P["overlay"], .58), 770, 84, 9),
    (mix(P["muted"], P["overlay"], .36), 856, 104, 15),
    (mix(P["overlay"], P["surface"], .25), 950, 128, 21),
    (mix(P["surface"], P["base"], .45), 1050, 120, 30),
]
dunes = [dune(b, a, s) for _, b, a, s in LAYERS]
lines = [d[0] for d in dunes]

defs = [f"""<linearGradient id="sky" x1="0" y1="0" x2="0" y2="720" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="{P['base']}"/><stop offset=".42" stop-color="{mix(P['overlay'], P['base'], .3)}"/>
<stop offset=".72" stop-color="{mix(P['iris'], P['overlay'], .7)}"/><stop offset=".9" stop-color="{mix(P['rose'], P['overlay'], .5)}"/>
<stop offset="1" stop-color="{mix(P['gold'], P['rose'], .55)}"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{mix(P['gold'], P['rose'], .2)}"/><stop offset="1" stop-color="{mix(P['rose'], P['love'], .35)}"/></linearGradient>
<radialGradient id="warm" cx="{SUN[0]}" cy="{SUN[1]}" r="760" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{P['rose']}" stop-opacity=".2"/><stop offset="1" stop-color="{P['rose']}" stop-opacity="0"/></radialGradient>
<clipPath id="disc"><circle cx="{SUN[0]}" cy="{SUN[1]}" r="{SUN[2]}"/></clipPath>
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/>
  <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 1.2 -.35"/>
</filter>"""]
for i, ((col, *_), pts) in enumerate(zip(LAYERS, lines)):
    # each dune is lit from the sun's side: a little lighter towards the sun, darker away from it
    lit, dark = mix(col, P["rose"], .12 - i * .02), mix(col, P["base"], .18 + i * .03)
    defs.append(f'<linearGradient id="d{i}" x1="0" y1="0" x2="{W}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{dark}"/>'
                f'<stop offset="{f(SUN[0] / W)}" stop-color="{lit}"/><stop offset="1" stop-color="{dark}"/></linearGradient>')
    defs.append(f'<clipPath id="c{i}"><path d="{poly(pts)} L{W + 160} {H + 20} L-80 {H + 20}Z"/></clipPath>')

add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
add("<defs>" + "".join(defs) + "</defs>")
add(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
add(f'<rect width="{W}" height="{H}" fill="url(#warm)"/>')

# ---------------------------------------------------------------- a few stars, only high up where the sky is darkest
for _ in range(90):
    x, y = rnd.uniform(0, W), rnd.random() ** 1.8 * 380
    add(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(rnd.uniform(.5, 1.3))}" fill="{P["text"]}" opacity="{f(rnd.uniform(.12, .5) * (1 - y / 420))}"/>')

# ---------------------------------------------------------------- the sun, plain, half behind the far dune
add(f'<circle cx="{SUN[0]}" cy="{SUN[1]}" r="{SUN[2]}" fill="url(#sun)"/>')

# ---------------------------------------------------------------- thin clouds near the horizon, as long lines
for _ in range(11):
    y = rnd.uniform(500, 630)
    x, w, h = rnd.uniform(-100, W - 200), rnd.uniform(220, 640), rnd.uniform(5, 11)
    near = abs(x + w / 2 - SUN[0]) < 520
    col = mix(P["rose"], P["gold"], .25) if near else mix(P["iris"], P["rose"], .3)
    add(f'<path d="M{f(x)} {f(y)} Q{f(x + w * .35)} {f(y - h)} {f(x + w)} {f(y + h * .15)} Q{f(x + w * .55)} {f(y + h * .45)} {f(x)} {f(y)}Z" fill="{col}" opacity="{f(rnd.uniform(.22, .4) if near else rnd.uniform(.12, .24))}"/>')

# ---------------------------------------------------------------- three birds heading home past the sun
for bx, by, s in ((1072, 520, 9), (1100, 534, 7), (1124, 512, 6)):
    add(f'<path d="M{bx - s} {by} q{s / 2} {-s / 2} {s} 0 q{s / 2} {-s / 2} {s} 0" stroke="{mix(P["base"], P["overlay"], .4)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>')

# ---------------------------------------------------------------- the dunes: flat fills, a lit crest, and wind ripples as contour lines
for i, ((col, base, amp, _), (pts, tips)) in enumerate(zip(LAYERS, dunes)):
    body = f"{poly(pts)} L{W + 160} {H + 20} L-80 {H + 20}Z"
    add(f'<path d="{body}" fill="url(#d{i})"/>')
    # wind ripples first, so the shadows lie over them
    gap, n = 6 + i * 4, 7 + i * 2
    r = random.Random(100 + i)
    for k in range(1, n + 1):
        wob, ph = r.uniform(2, 5 + i * 1.5), r.uniform(0, math.tau)
        rip = [(x, y + k * gap * (1 + k * .04) + wob * math.sin(x * .007 + ph + k)) for x, y in pts[::3]]
        add(f'<path d="{smooth(rip)}" stroke="{mix(col, P["rose"], .22)}" stroke-width="{f(.7 + i * .2)}" fill="none" opacity="{f(.34 * (1 - k / (n + 1)))}" clip-path="url(#c{i})"/>')
    # the slip face: the side of each crest turned away from the sun falls into shadow below a curved brink
    shade = mix(col, P["base"], .42)
    for tx, ty in tips:
        away = -1 if tx < SUN[0] else 1
        reach, depth = amp * rnd.uniform(1.6, 2.6), amp * rnd.uniform(1.1, 1.6) + 40
        edge = [(x, y) for x, y in pts if 0 <= (x - tx) * away <= reach]
        if len(edge) < 2:
            continue
        ex, ey = edge[-1]
        add(f'<path d="{poly(edge)} Q{f(tx + away * reach * .12)} {f(ty + depth)} {f(tx)} {f(ty)}Z" fill="{shade}" opacity=".5" clip-path="url(#c{i})"/>')
    crest = mix(P["rose"], col, .3 + i * .1)
    add(f'<path d="{poly(pts)}" stroke="{crest}" stroke-width="{f(1.1 + i * .25)}" fill="none" stroke-linejoin="round" opacity="{f(.6 - i * .07)}"/>')

add(f'<rect width="{W}" height="{H}" filter="url(#grain)" opacity=".07"/>')  # fine grain keeps the gradients from banding
add("</svg>")
print("\n".join(out))
