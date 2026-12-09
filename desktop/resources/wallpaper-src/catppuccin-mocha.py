"""Catppuccin Mocha wallpaper: a still lake at night under pastel hills, in the Catppuccin Mocha palette (MIT, catppuccin.com).

Soft on purpose: low contrast, smooth light. The detail lives in the silhouettes: pine forests along each ridge,
a cabin with one warm window on the far shore, big pines framing the near shore, and the whole night mirrored
in the lake with a moon path on the water. Each layer is a little darker and cooler than the one behind it.
Lines up with the "mocha" live scene (src/live-scenes.ts): moon at (1477, 250), stars above y 450, horizon haze
near y 560, mist bands at y 648-820 and 842-1026 (the lower one lies on the water).
Drawn on 1920x1080, rendered at 2x by render.sh. Seeded, so the same picture comes out every time.
"""
import math
import random

W, H = 1920, 1080
SHORE = 884                      # the waterline
rnd = random.Random(7)
out = []
add = out.append

M = dict(rosewater="#f5e0dc", flamingo="#f2cdcd", pink="#f5c2e7", mauve="#cba6f7", peach="#fab387", yellow="#f9e2af",
         lavender="#b4befe", blue="#89b4fa", sapphire="#74c7ec", text="#cdd6f4",
         surface0="#313244", base="#1e1e2e", mantle="#181825", crust="#11111b")


def mix(a, b, t):
    """Blend two hex colours, t=0 gives a, t=1 gives b."""
    ca = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    cb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(ca, cb))


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def smooth(pts):
    d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        d += (f" C{f(p1[0] + (p2[0] - p0[0]) / 6)} {f(p1[1] + (p2[1] - p0[1]) / 6)}"
              f" {f(p2[0] - (p3[0] - p1[0]) / 6)} {f(p2[1] - (p3[1] - p1[1]) / 6)} {f(p2[0])} {f(p2[1])}")
    return d


def hill(base, amp, seed, step=60, sharp=1.0):
    r = random.Random(seed)
    ph = [r.uniform(0, math.tau) for _ in range(3)]
    fr = [r.uniform(.0018, .0028) * sharp, r.uniform(.004, .006) * sharp, r.uniform(.009, .012) * sharp]
    return [(x, base - amp * (.62 * math.sin(x * fr[0] + ph[0]) + .28 * math.sin(x * fr[1] + ph[1]) + .1 * math.sin(x * fr[2] + ph[2])))
            for x in range(-60, W + 120, step)]


def ridge_y(pts, x):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return pts[-1][1]


def pine(x, foot, h, w=None):
    """A pine silhouette: tiers of soft drooping boughs, each side drawn on its own so it never mirrors, a spire on top."""
    w = w or h * .36
    tiers = max(5, int(h / 8))
    step = h * .95 / tiers
    top = (x + rnd.uniform(-1, 1) * w * .02, foot - h)

    def side(sgn):
        segs, prev = [], top
        for k in range(tiers):
            yb = foot - h + step * (k + 1)
            half = w / 2 * ((k + 1) / tiers) ** .85 * rnd.uniform(.82, 1.16)
            tip = (x + sgn * half, yb + step * rnd.uniform(.05, .3))
            ctrl = (x + sgn * half * rnd.uniform(.55, .8), yb - step * .7)
            segs.append((prev, ctrl, tip))
            inner = (x + sgn * half * rnd.uniform(.3, .5), yb - step * .05)
            segs.append((tip, None, inner))
            prev = inner
        return segs

    def draw(segs):
        return " ".join(f"Q{f(c[0])} {f(c[1])} {f(e[0])} {f(e[1])}" if c else f"L{f(e[0])} {f(e[1])}" for _, c, e in segs)

    right, left = side(1), side(-1)
    tw = max(1.2, w * .045)
    back = [(e, c, s0) for s0, c, e in reversed(left)]  # the left side, walked bottom to top
    return (f"M{f(top[0])} {f(top[1])} " + draw(right) + f" L{f(x + tw)} {f(foot)} L{f(x - tw)} {f(foot)} L{f(back[0][0][0])} {f(back[0][0][1])} "
            + draw([(a, c, b) for a, c, b in back]) + "Z")


def forest(pts, x0, x1, hmin, hmax, gap, density=.85, sink=6):
    """Pines along a ridge line: a row of uneven heights, some gaps, feet tucked just below the ridge."""
    d = []
    x = x0
    while x < x1:
        if rnd.random() < density:
            h = rnd.uniform(hmin, hmax)
            d.append(pine(x, ridge_y(pts, x) + sink, h))
        x += gap * rnd.uniform(.5, 1.2)
    return " ".join(d)


add(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
defs = [f"""<linearGradient id="sky" x1="0" y1="0" x2="0" y2="{SHORE}" gradientUnits="userSpaceOnUse">
  <stop offset="0" stop-color="{M['crust']}"/><stop offset=".5" stop-color="{M['base']}"/>
  <stop offset=".8" stop-color="{mix(M['base'], M['mauve'], .22)}"/><stop offset="1" stop-color="{mix(M['base'], M['peach'], .3)}"/>
</linearGradient>
<linearGradient id="water" x1="0" y1="{SHORE}" x2="0" y2="{H}" gradientUnits="userSpaceOnUse">
  <stop offset="0" stop-color="{M['base']}" stop-opacity=".25"/><stop offset="1" stop-color="{M['crust']}" stop-opacity=".8"/>
</linearGradient>
<radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{M['peach']}" stop-opacity=".32"/><stop offset=".5" stop-color="{M['pink']}" stop-opacity=".12"/><stop offset="1" stop-color="{M['pink']}" stop-opacity="0"/></radialGradient>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{M['lavender']}" stop-opacity=".16"/><stop offset="1" stop-color="{M['lavender']}" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{M['peach']}" stop-opacity=".55"/><stop offset=".4" stop-color="{M['peach']}" stop-opacity=".14"/><stop offset="1" stop-color="{M['peach']}" stop-opacity="0"/></radialGradient>
<radialGradient id="cloud" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{M['lavender']}" stop-opacity=".22"/><stop offset=".6" stop-color="{M['mauve']}" stop-opacity=".08"/><stop offset="1" stop-color="{M['mauve']}" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="haze" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="ripple" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".0016 .07" numOctaves="2" seed="9" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feGaussianBlur in="d" stdDeviation=".9 1.6"/>
</filter>
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/>
  <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 1.2 -.35"/>
</filter>
<clipPath id="above"><rect width="{W}" height="{SHORE}"/></clipPath>
<clipPath id="below"><rect y="{SHORE}" width="{W}" height="{H - SHORE}"/></clipPath>"""]

# far to near: the back ridges take the warm sky light, each one forward sinks toward crust
layers = [
    (600, 150, 11, mix(M['mauve'], M['base'], .38), mix(M['pink'], M['base'], .5), M['rosewater'], 40, 1.9),
    (680, 120, 23, mix(M['pink'], M['base'], .5), mix(M['mauve'], M['base'], .6), M['pink'], 40, 1.9),
    (760, 80, 5, mix(M['lavender'], M['base'], .6), mix(M['blue'], M['mantle'], .7), M['lavender'], 60, 1.0),
    (830, 62, 41, mix(M['blue'], M['base'], .72), mix(M['sapphire'], M['crust'], .8), M['blue'], 60, 1.0),
]
for i, l in enumerate(layers):
    defs.append(f'<linearGradient id="h{i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{l[3]}"/><stop offset="1" stop-color="{l[4]}"/></linearGradient>')
add("<defs>" + "".join(defs) + "</defs>")

# ---------------------------------------------------------------- the world above the water (drawn once, mirrored below)
add('<g id="world" clip-path="url(#above)">')
add(f'<rect width="{W}" height="{SHORE}" fill="url(#sky)"/>')
add(f'<ellipse cx="820" cy="620" rx="1100" ry="260" fill="url(#glow)"/>')
add(f'<ellipse cx="820" cy="640" rx="520" ry="120" fill="url(#glow)"/>')
for cx, cy, rx, ry in ((420, 300, 360, 46), (640, 340, 300, 30), (1040, 420, 420, 40), (1780, 380, 280, 34), (260, 430, 240, 22)):
    add(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#cloud)"/>')  # thin lavender cloud banks
for _ in range(190):  # stars, thinning toward the horizon
    x, y = rnd.uniform(0, W), rnd.uniform(0, 1) ** 1.7 * 520
    if math.hypot(x - 1477, y - 250) < 90:
        continue
    r = rnd.choice([.6, .7, .8, 1, 1.3]) if rnd.random() > .06 else 1.8
    add(f'<circle cx="{f(x)}" cy="{f(y)}" r="{r}" fill="{rnd.choice([M["text"], M["rosewater"], M["lavender"]])}" opacity="{f(rnd.uniform(.25, .85) * (1 - y / 700))}"/>')
mx, my, mr = 1477, 250, 44  # a crescent moon, cut by a circle of sky
add(f'<circle cx="{mx}" cy="{my}" r="{mr * 3}" fill="url(#halo)"/>')
add(f'<mask id="cres"><rect width="{W}" height="{H}" fill="#fff"/><circle cx="{mx + 18}" cy="{my - 12}" r="{mr - 4}" fill="#000"/></mask>')
add(f'<circle cx="{mx}" cy="{my}" r="{mr}" fill="{M["rosewater"]}" mask="url(#cres)"/>')
for bx, by, s in ((1180, 330, 1), (1204, 322, .8), (1226, 334, .7)):  # three night birds crossing toward the moon
    add(f'<path d="M{f(bx - 7 * s)} {f(by - 2 * s)} Q{f(bx - 3 * s)} {f(by - 5 * s)} {bx} {by} Q{f(bx + 3 * s)} {f(by - 5 * s)} {f(bx + 7 * s)} {f(by - 2 * s)}" stroke="{mix(M["base"], M["crust"], .5)}" stroke-width="1.3" fill="none" stroke-linecap="round"/>')

ridges = []
for i, (base, amp, seed, _, _, rim, step, sharp) in enumerate(layers):
    pts = hill(base, amp, seed, step=step, sharp=sharp)
    ridges.append(pts)
    edge = smooth(pts)
    shape = edge + f" L{W + 120} {H} L-60 {H}Z"
    if i:  # a soft shadow cast on the ridge behind
        add(f'<path d="{shape}" fill="{M["crust"]}" opacity=".35" filter="url(#soft)" transform="translate(0 -10)"/>')
    add(f'<path d="{shape}" fill="url(#h{i})"/>')
    if i < 2:  # the big ridges get a shadow side away from the moon and soft contour lines, so they read as land, not a gradient
        cid = f"r{i}"
        add(f'<clipPath id="{cid}"><path d="{shape}"/></clipPath><g clip-path="url(#{cid})">')
        shade = "".join(f'<path d="M{f(x0)} {f(y0)} L{f(x1 + 1)} {f(y1)} L{f(x1 + 261)} {H} L{f(x0 + 260)} {H}Z"/>'
                        for (x0, y0), (x1, y1) in zip(pts, pts[1:]) if y1 > y0 + 1.5 and x0 < 1477)  # slopes facing away from the moon
        add(f'<g fill="{M["crust"]}" opacity=".16" filter="url(#haze)">{shade}</g>')
        for k in range(1, 9):
            off = [(x, y + k * (11 + k * 3) + 6 * math.sin(x / 90 + k)) for x, y in pts]
            add(f'<path d="{smooth(off)}" fill="none" stroke="{rim}" stroke-width=".9" stroke-dasharray="{rnd.randint(60, 200)} {rnd.randint(20, 90)}" opacity="{f(.13 - k * .012)}"/>')
        add("</g>")
    add(f'<path d="{edge}" fill="none" stroke="{rim}" stroke-width="1.4" opacity="{f(.36 - i * .05)}"/>')  # the lit rim
    if i == 2:
        add(f'<path d="{forest(pts, -20, W + 20, 12, 26, 11, .8)}" fill="{mix(layers[2][3], M["mantle"], .45)}"/>')
    if i == 3:
        add(f'<path d="{forest(pts, -20, W + 20, 18, 44, 13, .9, 8)}" fill="{mix(layers[3][3], M["crust"], .55)}"/>')
    if i < 3:  # mist pooling in the valley in front of this ridge
        add(f'<ellipse cx="{f(rnd.uniform(400, 1500))}" cy="{f(base + amp * .6)}" rx="{f(rnd.uniform(380, 620))}" ry="30" fill="{mix(M["lavender"], M["base"], .5)}" opacity=".14" filter="url(#haze)"/>')

# the cabin on the far shore: dark timber, one warm window, a thread of smoke
cx, cy = 640, SHORE - 2
cab = mix(M["crust"], M["base"], .3)
add(f'<circle cx="{cx + 6}" cy="{cy - 24}" r="70" fill="url(#lamp)"/>')
add(f'<path d="M{cx - 30} {cy} V{cy - 26} L{cx - 36} {cy - 26} L{cx + 2} {cy - 52} L{cx + 40} {cy - 26} L{cx + 34} {cy - 26} V{cy}Z" fill="{cab}"/>')
add(f'<path d="M{cx - 36} {cy - 26} L{cx + 2} {cy - 52} L{cx + 40} {cy - 26}" stroke="{mix(M["lavender"], M["base"], .55)}" stroke-width="1.2" fill="none" opacity=".7"/>')
add(f'<rect x="{cx + 18}" y="{cy - 50}" width="7" height="14" fill="{cab}"/>')
add(f'<rect x="{cx - 4}" y="{cy - 20}" width="14" height="12" rx="1.5" fill="{M["peach"]}"/><rect x="{cx - 4}" y="{cy - 20}" width="14" height="12" rx="1.5" fill="{M["yellow"]}" opacity=".45"/>')
add(f'<path d="M{cx + 3} {cy - 20} V{cy - 8} M{cx - 4} {cy - 14} H{cx + 10}" stroke="{cab}" stroke-width="1.4"/>')
smoke = [(cx + 21, cy - 52), (cx + 16, cy - 80), (cx + 28, cy - 110), (cx + 18, cy - 140), (cx + 34, cy - 176)]
add(f'<path d="{smooth(smoke)}" stroke="{M["lavender"]}" stroke-width="5" fill="none" opacity=".12" stroke-linecap="round" filter="url(#soft)"/>')
add(f'<path d="{forest([(cx - 160, SHORE), (cx - 50, SHORE)], cx - 150, cx - 46, 34, 70, 14, 1, 2)}" fill="{mix(M["crust"], M["base"], .25)}"/>')
add(f'<path d="{forest([(cx + 60, SHORE), (cx + 180, SHORE)], cx + 56, cx + 170, 26, 58, 15, 1, 2)}" fill="{mix(M["crust"], M["base"], .25)}"/>')
add("</g>")

# ---------------------------------------------------------------- the lake: the world mirrored, rippled, then tinted
add(f'<rect y="{SHORE}" width="{W}" height="{H - SHORE}" fill="{M["mantle"]}"/>')
add(f'<g clip-path="url(#below)"><g filter="url(#ripple)" opacity=".62"><use xlink:href="#world" href="#world" transform="translate(0 {2 * SHORE}) scale(1 -1)"/></g></g>')
add(f'<rect y="{SHORE}" width="{W}" height="{H - SHORE}" fill="url(#water)"/>')
for _ in range(70):  # a moon path: broken light on the water, wider as it comes closer
    t = rnd.random() ** 1.4
    y = SHORE + 6 + t * (H - SHORE - 6)
    w = rnd.uniform(8, 30) * (1 + t * 2.4)
    x = mx + rnd.gauss(0, 10 + t * 26)
    add(f'<rect x="{f(x - w / 2)}" y="{f(y)}" width="{f(w)}" height="{f(1.2 + t * 1.6)}" rx="1" fill="{M["rosewater"]}" opacity="{f(rnd.uniform(.12, .42) * (1 - t * .5))}"/>')
for _ in range(26):  # the window's warm reflection
    t = rnd.random()
    y = SHORE + 4 + t * 120
    w = rnd.uniform(5, 16) * (1 + t)
    add(f'<rect x="{f(cx + 3 - w / 2 + rnd.gauss(0, 3))}" y="{f(y)}" width="{f(w)}" height="1.4" rx=".7" fill="{M["peach"]}" opacity="{f(rnd.uniform(.12, .38) * (1 - t * .7))}"/>')
for _ in range(60):  # fine ripple lines catching the sky
    y = SHORE + 4 + rnd.random() ** 1.3 * (H - SHORE - 4)
    x, w = rnd.uniform(-40, W), rnd.uniform(40, 220)
    add(f'<path d="M{f(x)} {f(y)} h{f(w)}" stroke="{M["lavender"]}" stroke-width=".8" opacity="{f(rnd.uniform(.04, .12))}"/>')
add(f'<path d="M0 {SHORE} H{W}" stroke="{mix(M["lavender"], M["base"], .5)}" stroke-width="1" opacity=".35"/>')

# ---------------------------------------------------------------- the near shore: big pines framing the view, a small jetty
near = mix(M["crust"], M["mantle"], .3)
rimc = mix(M["lavender"], M["base"], .35)
bank_l = [(-20, 900), (80, 930), (180, 990), (260, 1040), (330, 1100)]
bank_r = [(1960, 960), (1840, 990), (1760, 1040), (1720, 1100)]
add(f'<path d="{smooth(bank_l)} L-20 1100Z" fill="{near}"/>')
add(f'<path d="{smooth(bank_r)} L1960 1100Z" fill="{near}"/>')
add(f'<path d="{smooth(bank_l)}" stroke="{rimc}" stroke-width="1.2" fill="none" opacity=".3"/>')
for x, foot, h in ((40, 1000, 520), (130, 1010, 430), (-30, 1040, 600), (210, 1060, 330), (270, 1080, 240)):
    add(f'<path d="{pine(x, foot, h, h * .38)}" fill="{near}"/>')
for x, foot, h in ((1890, 1020, 380), (1820, 1050, 300), (1950, 1060, 470), (1760, 1080, 210)):
    add(f'<path d="{pine(x, foot, h, h * .38)}" fill="{near}"/>')
for _ in range(70):  # reeds at the water's edge
    x = rnd.uniform(120, 330)
    y = ridge_y(bank_l, x) + rnd.uniform(2, 16)
    h, lean = rnd.uniform(14, 46), rnd.uniform(-8, 8)
    add(f'<path d="M{f(x)} {f(y)} q{f(lean * .3)} {f(-h * .6)} {f(lean)} {f(-h)}" stroke="{near}" stroke-width="1.6" fill="none" stroke-linecap="round"/>')

add(f'<rect width="{W}" height="{H}" filter="url(#grain)" opacity=".07"/>')  # fine grain keeps the gradients from banding
add("</svg>")
print("\n".join(out))
