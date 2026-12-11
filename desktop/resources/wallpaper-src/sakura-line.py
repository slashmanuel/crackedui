"""Sakura Line wallpaper, ink woodblock: a level crossing under a weeping cherry, a red sun behind the hills.

Direction: refs/direction.md. Paper and greys plus one red; red only where the eye should land (sun, blossom, lamp).
Everything is ink contour with a hand wobble, hatching and flat fills: no glows, no gradient balls.
Drawn on 1920x1080 and rendered at 2x (3840x2160) by render.sh. Seeded, so the same picture comes out every time.
Room for the theme's parts: clock top-right (open sky), widgets top-left (blossom), shortcuts bottom-left, dock on the road.
"""
import math
import random

W, H = 1920, 1080
rnd = random.Random(23)
out = []
add = out.append

PAPER, PAPER_HI = "#d6d0c5", "#ebe5da"
SKY = "#b1aba2"
G1, G2, G3, G4 = "#a19b93", "#827c76", "#5f5a57", "#3a3637"
INK = "#17141a"
RED, RED_D, RED_L, RED_XL = "#cf2028", "#7e0e17", "#e2393b", "#f26a5e"
SUN = (1330, 404, 188)


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def smooth(pts, closed=False):
    """Catmull-Rom through the points, as cubic curves."""
    if closed:
        pts = pts + pts[:3]
    d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    for i in range(len(pts) - 3 if closed else len(pts) - 1):
        p0 = pts[i - 1] if i > 0 else pts[0]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}"
    return d + ("Z" if closed else "")


def tail(d):
    """A smooth() path without its opening move, to continue another path."""
    return d[d.index(" C"):]


def wobble(pts, amp=1.2):
    return [(x + rnd.uniform(-amp, amp), y + rnd.uniform(-amp, amp)) for x, y in pts]


def line(pts, w=1.4, col=INK, op=1.0, amp=.8):
    add(f'<path d="{smooth(wobble(pts, amp))}" fill="none" stroke="{col}" stroke-width="{f(w)}" stroke-linecap="round" stroke-linejoin="round" opacity="{f(op)}"/>')


def ridge(x0, x1, base, amp, step, seed, rough=1.0):
    r = random.Random(seed)
    ph = [r.uniform(0, 6.28) for _ in range(5)]
    pts = []
    x = x0
    while x <= x1:
        y = base - amp * (.5 * math.sin(x / 260 + ph[0]) + .28 * math.sin(x / 113 + ph[1]) + .14 * math.sin(x / 47 + ph[2]) * rough + .07 * math.sin(x / 19 + ph[3]) * rough)
        pts.append((x, y))
        x += step
    return pts


def height_at(pts, x):
    return next(y for px, y in pts if px >= x)


clip_n = [0]


def clip(d):
    clip_n[0] += 1
    cid = f"c{clip_n[0]}"
    add(f'<clipPath id="{cid}"><path d="{d}"/></clipPath>')
    return cid


def hatch(cid, x0, y0, x1, y1, ang, gap, w=.9, col=INK, op=.55, broken=False):
    """Parallel engraving lines across a box, kept inside a shape. broken=True breaks them like a worn block."""
    a = math.radians(ang)
    dx, dy = math.cos(a), math.sin(a)
    nx, ny = -dy, dx
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    R = math.hypot(x1 - x0, y1 - y0) / 2 + 10
    parts = []
    k = -R
    while k < R:
        px, py = cx + nx * k, cy + ny * k
        t = -R
        while t < R:
            t2 = min(R, t + (rnd.uniform(20, 90) if broken else R * 2))
            parts.append(f"M{f(px + dx * t + rnd.uniform(-.6, .6))} {f(py + dy * t)} L{f(px + dx * t2)} {f(py + dy * t2 + rnd.uniform(-.6, .6))}")
            t = t2 + (rnd.uniform(6, 26) if broken else 0)
        k += gap * rnd.uniform(.85, 1.15)
    add(f'<g clip-path="url(#{cid})"><path d="{" ".join(parts)}" stroke="{col}" stroke-width="{f(w)}" opacity="{f(op)}" fill="none"/></g>')


def kasumi(x0, x1, y, h, col=PAPER):
    """A flat mist band with rounded ends and a softly waving edge, the old woodblock way to cut a scene into layers."""
    r = h / 2
    top = [(x0 + r, y)]
    x = x0 + r
    while x < x1 - r:
        x = min(x + rnd.uniform(60, 140), x1 - r)
        top.append((x, y + rnd.uniform(-4, 4)))
    bot = [(px, y + h + rnd.uniform(-3, 3)) for px, _ in reversed(top)]
    d = smooth(top) + f" A{f(r)} {f(r)} 0 0 1 {f(bot[0][0])} {f(bot[0][1])}" + tail(smooth(bot)) + f" A{f(r)} {f(r)} 0 0 1 {f(top[0][0])} {f(top[0][1])}Z"
    add(f'<path d="{d}" fill="{col}" stroke="{G2}" stroke-width=".8" stroke-opacity=".6"/>')


# ---------------------------------------------------------------- defs
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
add(f"""<defs>
<linearGradient id="bokashi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{G3}" stop-opacity=".9"/><stop offset="1" stop-color="{G3}" stop-opacity="0"/></linearGradient>
<filter id="paper" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4"/>
  <feColorMatrix values="0 0 0 0 .32  0 0 0 0 .29  0 0 0 0 .27  0 0 0 -1.4 .9"/>
</filter>
<filter id="fibres" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".012 .3" numOctaves="2" seed="7"/>
  <feColorMatrix values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92  0 0 0 1.6 -.9"/>
</filter>
<filter id="press" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="2" seed="12" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<symbol id="bl" viewBox="-10 -10 20 20" overflow="visible">
  <g fill="currentColor">{"".join(f'<path transform="rotate({a})" d="M0 0 C-3.6 -2.4 -4.4 -6.8 -1.7 -9.4 L0 -8 L1.7 -9.4 C4.4 -6.8 3.6 -2.4 0 0Z"/>' for a in range(0, 360, 72))}</g>
</symbol>
<symbol id="pt" viewBox="-6 -4 12 8" overflow="visible"><path d="M-5.5 0 C-3 -3.6 3 -3.6 5.5 -.4 L4.4 0 L5.5 .4 C3 3.6 -3 3.6 -5.5 0Z" fill="currentColor"/></symbol>
<symbol id="bird" viewBox="-6 -6 12 12" overflow="visible"><path d="M-1.6 0 C-1.6 -2.6 1.4 -3 1.8 -1.2 L3.6 -1.4 L2 -.2 C2.4 2 1.2 3.4 -.4 3.4 L-1 5.2 L-1.4 3.2 C-2.4 2.6 -2.6 1.4 -1.6 0Z" fill="{INK}"/></symbol>
<symbol id="fly" viewBox="-10 -6 20 12" overflow="visible"><path d="M-9 -1 Q-4 -5 0 0 Q4 -5 9 -1 Q4 -3 0 2 Q-4 -3 -9 -1Z" fill="{INK}"/></symbol>
</defs>""")
add('<g filter="url(#press)">')

# ---------------------------------------------------------------- sky, sun, wisps
add(f'<rect width="{W}" height="{H}" fill="{SKY}"/>')
add(f'<rect width="{W}" height="300" fill="url(#bokashi)"/>')
sx, sy, sr = SUN
add(f'<circle cx="{sx}" cy="{sy}" r="{sr}" fill="{RED}"/>')
cid = clip(f"M{sx - sr} {sy} a{sr} {sr} 0 1 0 {sr * 2} 0 a{sr} {sr} 0 1 0 {-sr * 2} 0Z")
# ink pressed unevenly into the paper, so the sun reads printed, not filled
add(f'<g clip-path="url(#{cid})">' + "".join(f'<circle cx="{f(sx + rnd.uniform(-sr, sr))}" cy="{f(sy + rnd.uniform(-sr, sr))}" r="{f(rnd.uniform(.6, 2.2))}" fill="{rnd.choice([RED_L, RED_D, "#e8a093"])}" opacity="{f(rnd.uniform(.25, .6))}"/>' for _ in range(900)) + "</g>")
hatch(cid, sx - sr, sy + sr * .35, sx + sr, sy + sr, 0, 7, w=1.1, col=RED_D, op=.35)
for wy, wx0, wx1 in ((360, 1180, 1460), (382, 1240, 1520), (452, 1120, 1400)):  # thin cloud wisps across the sun
    pts = [(x, wy + 4 * math.sin(x / 40)) for x in range(wx0, wx1 + 1, 20)]
    add(f'<path d="{smooth(pts)}" stroke="{PAPER_HI}" stroke-width="5" stroke-linecap="round" fill="none"/>')
    line(pts, w=.8, op=.5, amp=.3)
for bx, by, s in ((1060, 300, 1), (1090, 286, .8), (1124, 296, .9), (1012, 318, .7), (1150, 276, .6)):
    add(f'<use href="#fly" x="{f(bx - 10 * s)}" y="{f(by - 6 * s)}" width="{f(20 * s)}" height="{f(12 * s)}"/>')

# ---------------------------------------------------------------- the far mountain, half over the sun
mt = wobble([(760, 700), (880, 600), (960, 520), (1010, 470), (1052, 430), (1080, 422), (1112, 440), (1170, 492), (1240, 540), (1330, 590), (1440, 628), (1600, 662), (1800, 690), (1960, 700)], 3)
d = smooth(mt) + " L1960 1080 L760 1080Z"
add(f'<path d="{d}" fill="{G1}"/>')
cid = clip(d)
hatch(cid, 760, 420, 1100, 720, 62, 6, w=.8, op=.5, broken=True)   # the shadowed west face
hatch(cid, 1060, 430, 1500, 700, -28, 11, w=.6, op=.28, broken=True)
for _ in range(9):  # ravines running down the slopes
    x0 = rnd.uniform(900, 1500)
    y0 = height_at(mt, x0) + 8
    line([(x0, y0), (x0 + rnd.uniform(-14, 6), y0 + 40), (x0 + rnd.uniform(-22, 12), y0 + 90)], w=.9, op=.55)
line(mt, w=1.8)
kasumi(1180, 1960, 600, 22)
kasumi(700, 1240, 640, 14)

# ---------------------------------------------------------------- mid hills from the left, a pagoda among trees
hill = ridge(-10, 1300, 640, 70, 16, 3)
hill = [(x, y + max(0, (x - 900) * .12)) for x, y in hill]
d = smooth(hill) + " L1300 1080 L-10 1080Z"
add(f'<path d="{d}" fill="{G2}"/>')
cid = clip(d)
for k in range(1, 9):  # engraving lines that follow the hill's shape
    off = [(x, y + k * 9 + rnd.uniform(-1, 1)) for x, y in hill]
    add(f'<g clip-path="url(#{cid})"><path d="{smooth(off)}" stroke="{INK}" stroke-width="{f(.9 - k * .05)}" stroke-dasharray="{rnd.randint(40, 120)} {rnd.randint(10, 40)}" opacity="{f(.5 - k * .04)}" fill="none"/></g>')
for x in range(20, 1200, 26):  # trees along the ridge: small inked crowns
    y = height_at(hill, x) + 4
    r = rnd.uniform(9, 16)
    crown = [(x + math.cos(t) * r * rnd.uniform(.8, 1.15), y - r * .7 + math.sin(t) * r * .75) for t in [i * math.tau / 9 for i in range(9)]]
    add(f'<path d="{smooth(crown, True)}" fill="{G3}" stroke="{INK}" stroke-width="1"/>')
    add(f'<path d="M{f(x - r * .5)} {f(y - r * .6)} q{f(r * .4)} {f(-r * .5)} {f(r)} 0" stroke="{G1}" stroke-width="1" fill="none" opacity=".8"/>')
px, py = 520, 610  # pagoda roofs rising out of the trees, eaves tipped up
for i, (w, h) in enumerate(((70, 18), (58, 16), (46, 14))):
    y = py - i * 30
    add(f'<rect x="{px - w * .4}" y="{y}" width="{w * .8}" height="12" fill="{G3}" stroke="{INK}" stroke-width="1"/>')
    add(f'<path d="M{px - w} {y} Q{px} {y - 6} {px + w} {y} L{px + w - 10} {y - h * .4} L{px + w * .35} {y - h} L{px - w * .35} {y - h} L{px - w + 10} {y - h * .4}Z" fill="{G4}" stroke="{INK}" stroke-width="1.2"/>')
    add(f'<path d="M{px - w + 4} {y - 1} H{px + w - 4}" stroke="{PAPER_HI}" stroke-width="1" opacity=".6"/>')
add(f'<path d="M{px} {py - 74} V{py - 120}" stroke="{INK}" stroke-width="2.4"/>' + "".join(f'<path d="M{px - 6} {py - 82 - k * 7} H{px + 6}" stroke="{INK}" stroke-width="1.4"/>' for k in range(5)))
line(hill, w=1.6)
kasumi(280, 900, 684, 12)

# ---------------------------------------------------------------- the plain: paddies, farmhouses
add(f'<path d="M0 704 L1920 704 L1920 1080 L0 1080Z" fill="{PAPER}"/>')
for i in range(1, 16):
    y = 704 + (i / 15) ** 1.8 * 86
    add(f'<path d="M0 {f(y)} L1920 {f(y)}" stroke="{G2}" stroke-width="{f(.5 + i * .05)}" opacity="{f(.35 + i * .02)}"/>')
for _ in range(30):  # rice stubble in the near paddies
    x, y = rnd.uniform(0, 1920), rnd.uniform(740, 790)
    add(f'<path d="M{f(x)} {f(y)} l-2 -5 M{f(x)} {f(y)} l2 -6 M{f(x)} {f(y)} l0 -6" stroke="{G3}" stroke-width=".8"/>')
for hx, hw in ((300, 120), (1460, 140)):
    hy = 750
    roof = f"M{hx - 12} {hy - 28} L{hx + 14} {hy - 52} L{hx + hw - 14} {hy - 52} L{hx + hw + 12} {hy - 28}Z"
    add(f'<rect x="{hx}" y="{hy - 30}" width="{hw}" height="30" fill="{G3}" stroke="{INK}" stroke-width="1.2"/>')
    add(f'<path d="{roof}" fill="{G4}" stroke="{INK}" stroke-width="1.2"/>')
    hatch(clip(roof), hx - 12, hy - 52, hx + hw + 12, hy - 28, 90, 4, w=.8, op=.6)
    for k in range(3):
        wx = hx + 14 + k * (hw - 40) / 2
        add(f'<rect x="{f(wx)}" y="{hy - 22}" width="12" height="14" fill="{PAPER_HI}" stroke="{INK}" stroke-width=".9"/><path d="M{f(wx + 6)} {hy - 22} V{hy - 8}" stroke="{INK}" stroke-width=".7"/>')

# ---------------------------------------------------------------- the road, running back into the mist
road = "M600 1080 L938 706 L982 706 L1330 1080Z"
add(f'<path d="{road}" fill="#c4bdb2"/>')
hatch(clip(road), 600, 706, 1330, 1080, 90, 9, w=.6, op=.16, broken=True)
line([(600, 1080), (938, 706)], w=1.6)
line([(1330, 1080), (982, 706)], w=1.6)
for t0 in [i / 11 for i in range(11)]:  # the centre line, dashes shrinking with distance
    y0, y1 = 1080 - 374 * t0, 1080 - 374 * (t0 + .045)
    add(f'<path d="M{f(965 - 4 * (1 - t0))} {f(y0)} L963 {f(y1)}" stroke="{PAPER_HI}" stroke-width="{f(6 * (1 - t0) + .8)}" stroke-linecap="round"/>')
add(f'<path d="M688 958 L1238 958 L1248 974 L678 974Z" fill="{PAPER_HI}" stroke="{INK}" stroke-width=".8"/>')  # stop line
for x, y in ((760, 1030), (1150, 1000), (880, 1060)):
    line([(x, y), (x + 14, y - 4), (x + 22, y + 3), (x + 38, y)], w=.8, op=.6, amp=1.5)

# ---------------------------------------------------------------- embankment and rails
emb = "M0 836 L1920 826 L1920 904 L0 916Z"
add(f'<path d="{emb}" fill="{G2}"/>')
add(f'<g clip-path="url(#{clip(emb)})">' + "".join(f'<circle cx="{f(rnd.uniform(0, 1920))}" cy="{f(rnd.uniform(826, 916))}" r="{f(rnd.uniform(.6, 1.6))}" fill="{rnd.choice([INK, G4, PAPER_HI])}" opacity=".7"/>' for _ in range(2600)) + "</g>")
line([(0, 836), (1920, 826)], w=1.4)
line([(0, 916), (1920, 904)], w=1.4)
for ya, yb in ((846, 868), (880, 902)):
    for x in range(-6, 1930, 28):
        y = ya - x * .0052
        add(f'<path d="M{x} {f(y - 2)} h14 l2 {yb - ya + 6} h-14Z" fill="{G4}" stroke="{INK}" stroke-width=".7"/>')
    for y in (ya, yb):
        add(f'<path d="M0 {y} L1920 {f(y - 10)}" stroke="{INK}" stroke-width="4"/>')
        add(f'<path d="M0 {y - 1.3} L1920 {f(y - 11.3)}" stroke="{PAPER_HI}" stroke-width="1.3"/>')
add(f'<path d="M700 838 L1222 834 L1236 912 L686 918Z" fill="#b6afa4" stroke="{INK}" stroke-width="1.2"/>')  # plank panels where the road crosses
for k in range(1, 8):
    x = 700 + k * 65
    line([(x, 838), (x - 2, 917)], w=.9, op=.7, amp=.4)
for y in (846, 868, 880, 902):
    add(f'<path d="M694 {y - 1} L1230 {y - 4}" stroke="{INK}" stroke-width="3.4"/><path d="M694 {y - 2.2} L1230 {y - 5.2}" stroke="{PAPER_HI}" stroke-width="1.2"/>')

# ---------------------------------------------------------------- poles and wires
poles = [(1716, 262, 12), (1468, 470, 7), (1330, 566, 4.4), (1120, 640, 2.6), (1052, 672, 1.6)]
tops = []
for i, (x, top, w) in enumerate(poles):
    foot = 1100 if i == 0 else (840 if i == 1 else 712)
    add(f'<rect x="{f(x - w / 2)}" y="{top}" width="{f(w)}" height="{foot - top}" fill="{G4}" stroke="{INK}" stroke-width="{f(min(1.2, w * .2))}"/>')
    if w > 4:
        add(f'<path d="M{f(x + w * .2)} {top} V{foot}" stroke="{PAPER_HI}" stroke-width="{f(w * .15)}" opacity=".5"/>')
    arm = w * 7.5
    for k, (dy, s) in enumerate(((w * 2, 1), (w * 5.2, .72))):
        add(f'<rect x="{f(x - arm * s)}" y="{f(top + dy)}" width="{f(arm * 2 * s)}" height="{f(max(1.2, w * .5))}" fill="{INK}"/>')
        if w > 3:
            n = 4 if k == 0 else 3
            for j in range(n):
                ix = x - arm * s + arm * 2 * s * (j + .5) / n
                add(f'<rect x="{f(ix - w * .2)}" y="{f(top + dy - w * .7)}" width="{f(w * .4)}" height="{f(w * .7)}" rx="{f(w * .12)}" fill="{PAPER_HI}" stroke="{INK}" stroke-width=".7"/>')
    if i == 0:  # the near pole gets a transformer, step bolts, a stay wire and a number plate
        add(f'<rect x="{x - 28}" y="{top + 104}" width="22" height="46" rx="5" fill="{G3}" stroke="{INK}" stroke-width="1.2"/>')
        hatch(clip(f"M{x - 28} {top + 104} h22 v46 h-22Z"), x - 28, top + 104, x - 6, top + 150, 90, 3.5, w=.7, op=.5)
        line([(x - 17, top + 104), (x - 17, top + 70)], w=1.4)
        for k in range(16):
            add(f'<path d="M{x + (6 if k % 2 else -6)} {top + 200 + k * 34} h{8 if k % 2 else -8} v-4" stroke="{INK}" stroke-width="2" fill="none"/>')
        line([(x, top + 60), (x + 200, 1090)], w=1.3)
        add(f'<rect x="{x - 9}" y="{top + 300}" width="18" height="30" fill="{PAPER_HI}" stroke="{INK}" stroke-width="1"/>' + "".join(f'<path d="M{x - 5} {top + 306 + k * 6} h10" stroke="{INK}" stroke-width="1.2"/>' for k in range(3)))
    tops.append([(x - arm + j * arm * 2 / 3, top + w * 2 - w * .7) for j in range(4)])
for j in range(4):
    pts = [t[j] for t in tops]
    d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        d += f" Q{f((x0 + x1) / 2)} {f((y0 + y1) / 2 + (x0 - x1) * .1)} {f(x1)} {f(y1)}"
    add(f'<path d="{d}" stroke="{INK}" stroke-width="1.5" fill="none"/>')
    x0, y0 = pts[0]
    add(f'<path d="M{f(x0)} {f(y0)} Q{f(x0 - 880)} {f(y0 + 210 + j * 10)} -60 {f(y0 + 90 + j * 22)}" stroke="{INK}" stroke-width="1.8" fill="none"/>')
x0, y0 = tops[0][1]
for k, t in enumerate((.36, .39, .41, .47, .5)):  # birds sitting on the long wire
    bx = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * (x0 - 880) + t * t * -60
    by = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * (y0 + 220) + t * t * (y0 + 112)
    flip = f' transform="translate({f(bx * 2)} 0) scale(-1 1)"' if k % 2 else ""
    add(f'<use href="#bird" x="{f(bx - 7)}" y="{f(by - 13)}" width="14" height="14"{flip}/>')

# ---------------------------------------------------------------- the crossing signal: ink and paper, one red lamp
cx = 1290
add(f'<rect x="{cx - 7}" y="452" width="14" height="500" fill="{G4}" stroke="{INK}" stroke-width="1.3"/>')
for k in range(10):
    add(f'<rect x="{cx - 7}" y="{486 + k * 46}" width="14" height="22" fill="{PAPER_HI}" stroke="{INK}" stroke-width="1"/>')
for rot in (34, -34):
    add(f'<g transform="rotate({rot} {cx} 486)"><rect x="{cx - 74}" y="474" width="148" height="24" fill="{PAPER_HI}"/>'
        + "".join(f'<path d="M{cx - 74 + k * 24} 498 l12 -24 h12 l-12 24Z" fill="{INK}"/>' for k in range(6))
        + f'<rect x="{cx - 74}" y="474" width="148" height="24" fill="none" stroke="{INK}" stroke-width="2"/></g>')
add(f'<circle cx="{cx}" cy="486" r="6" fill="{INK}"/><circle cx="{cx - 1.5}" cy="484.5" r="1.8" fill="{PAPER_HI}"/>')
add(f'<rect x="{cx - 74}" y="566" width="148" height="9" fill="{INK}"/>')
for lx, lit in ((cx - 48, True), (cx + 48, False)):
    add(f'<rect x="{lx - 3}" y="575" width="6" height="12" fill="{INK}"/>')
    add(f'<circle cx="{lx}" cy="610" r="28" fill="{G4}" stroke="{INK}" stroke-width="2"/>')
    add(f'<circle cx="{lx}" cy="610" r="18" fill="{RED if lit else INK}" stroke="{INK}" stroke-width="1.4"/>')
    if lit:
        for rr in (7, 12):
            add(f'<circle cx="{lx}" cy="610" r="{rr}" fill="none" stroke="{RED_XL}" stroke-width=".9"/>')
        add(f'<path d="M{lx - 9} 604 q4 -6 10 -6" stroke="{PAPER_HI}" stroke-width="2.4" stroke-linecap="round" fill="none"/>')
        for k in range(10):  # light drawn as short red rays, the woodblock way
            a = math.radians(k * 36 + 18)
            add(f'<path d="M{f(lx + math.cos(a) * 34)} {f(610 + math.sin(a) * 34)} L{f(lx + math.cos(a) * 48)} {f(610 + math.sin(a) * 48)}" stroke="{RED}" stroke-width="2" stroke-linecap="round"/>')
    else:
        add(f'<path d="M{lx - 9} 604 q4 -6 10 -6" stroke="{G2}" stroke-width="1.6" stroke-linecap="round" fill="none"/>')
    add(f'<path d="M{lx - 31} 603 A32 32 0 0 1 {lx + 31} 603" stroke="{INK}" stroke-width="7" fill="none"/>')  # the visor
add(f'<rect x="{cx - 26}" y="664" width="52" height="30" rx="3" fill="{INK}"/><path d="M{cx - 14} 679 L{cx + 8} 670 L{cx + 8} 688Z" fill="{PAPER_HI}"/>')
add(f'<rect x="{cx + 10}" y="716" width="26" height="34" rx="3" fill="{G4}" stroke="{INK}" stroke-width="1.2"/>' + "".join(f'<path d="M{cx + 15} {723 + k * 5} h16" stroke="{INK}" stroke-width="1.4"/>' for k in range(5)))
add(f'<rect x="{cx - 26}" y="860" width="52" height="96" rx="4" fill="{G4}" stroke="{INK}" stroke-width="1.5"/>')
hatch(clip(f"M{cx - 26} 860 h52 v96 h-52Z"), cx - 26, 860, cx + 26, 956, 90, 4, w=.8, op=.55)
add(f'<rect x="{cx - 20}" y="876" width="40" height="28" fill="{INK}"/>' + "".join(f'<path d="M{cx - 16} {881 + k * 5} h32" stroke="{G2}" stroke-width="1.2"/>' for k in range(5)))
barm = 470
add(f'<rect x="{cx - barm}" y="874" width="{barm}" height="14" rx="6" fill="{PAPER_HI}"/>')
add("".join(f'<path d="M{cx - barm + 8 + k * 34} 888 l10 -14 h16 l-10 14Z" fill="{INK}"/>' for k in range(int(barm / 34) - 1)))
add(f'<rect x="{cx - barm}" y="874" width="{barm}" height="14" rx="6" fill="none" stroke="{INK}" stroke-width="1.8"/>')
for k in range(1, 16):  # the skirt hanging under the barrier arm
    x = cx - barm + k * barm / 16
    line([(x, 888), (x + rnd.uniform(-1, 1), 914 + rnd.uniform(-2, 2))], w=1.1, op=.85, amp=.3)
add(f'<circle cx="{cx - barm + 10}" cy="881" r="4.4" fill="{RED}" stroke="{INK}" stroke-width="1"/>')


# ---------------------------------------------------------------- the weeping cherry: ink limbs, red blossom, hanging strands
def limb(x, y, ang, length, width, depth, tips, wob=18.0):
    x2, y2 = x + math.cos(ang) * length, y + math.sin(ang) * length
    mx, my = (x + x2) / 2 + rnd.uniform(-wob, wob), (y + y2) / 2 + rnd.uniform(-wob, wob)
    w2 = width * .64
    nx, ny = -math.sin(ang), math.cos(ang)
    d = (f"M{f(x + nx * width / 2)} {f(y + ny * width / 2)} Q{f(mx + nx * (width + w2) / 4)} {f(my + ny * (width + w2) / 4)} {f(x2 + nx * w2 / 2)} {f(y2 + ny * w2 / 2)} "
         f"L{f(x2 - nx * w2 / 2)} {f(y2 - ny * w2 / 2)} Q{f(mx - nx * (width + w2) / 4)} {f(my - ny * (width + w2) / 4)} {f(x - nx * width / 2)} {f(y - ny * width / 2)}Z")
    add(f'<path d="{d}" fill="{INK}"/>')
    if width > 7:  # bark: pale lines along the limb
        for s in (-.2, .15):
            add(f'<path d="M{f(x + nx * width * s)} {f(y + ny * width * s)} Q{f(mx + nx * width * s)} {f(my + ny * width * s)} {f(x2 + nx * w2 * s)} {f(y2 + ny * w2 * s)}" stroke="{G2}" stroke-width=".9" fill="none" stroke-dasharray="{rnd.randint(14, 40)} {rnd.randint(6, 18)}"/>')
    if depth == 0 or w2 < 1.4:
        tips.append((x2, y2))
        return
    for da in [rnd.uniform(-.7, -.25), rnd.uniform(.2, .6)] + ([rnd.uniform(-.15, .15)] if depth > 2 and rnd.random() < .5 else []):
        limb(x2, y2, ang + da, length * rnd.uniform(.62, .8), w2, depth - 1, tips, wob * .8)
    tips.append((x2, y2))


def bloom_mass(cx_, cy_, rx, ry, n):
    """A clump of blossom: a dark red body, then flowers that get lighter toward the top, a few paper flecks."""
    body = [(cx_ + math.cos(t) * rx * rnd.uniform(.75, 1.1), cy_ + math.sin(t) * ry * rnd.uniform(.75, 1.1)) for t in [i * math.tau / 11 for i in range(11)]]
    add(f'<path d="{smooth(body, True)}" fill="{RED_D}" stroke="{INK}" stroke-width="1.1"/>')
    marks = []
    for _ in range(n):
        a, dd = rnd.uniform(0, math.tau), rnd.random() ** .6
        x, y = cx_ + math.cos(a) * rx * dd, cy_ + math.sin(a) * ry * dd
        up = (cy_ - y) / ry  # -1 bottom .. 1 top
        col = RED_L if up > .35 and rnd.random() < .6 else (RED if up > -.4 else rnd.choice([RED, RED_D]))
        if up > .55 and rnd.random() < .18:
            col = RED_XL
        marks.append((y, x, rnd.uniform(2.6, 5.2), col))
    for y, x, s, col in sorted(marks):
        add(f'<use href="#bl" x="{f(x - s)}" y="{f(y - s)}" width="{f(s * 2)}" height="{f(s * 2)}" color="{col}" transform="rotate({rnd.randint(0, 72)} {f(x)} {f(y)})"/>')
    for _ in range(n // 9):
        add(f'<circle cx="{f(cx_ + rnd.uniform(-rx, rx) * .8)}" cy="{f(cy_ - abs(rnd.gauss(0, ry * .5)))}" r="{f(rnd.uniform(.7, 1.4))}" fill="{PAPER_HI}" opacity=".85"/>')


trunk = [(40, 1090), (70, 960), (60, 820), (110, 640), (150, 520), (190, 430)]
trunk_r = [(250, 440), (215, 560), (190, 700), (200, 860), (230, 1090)]
d = smooth(trunk) + " L" + smooth(trunk_r)[1:] + "Z"
add(f'<path d="{d}" fill="{INK}"/>')
cid = clip(d)
for _ in range(14):
    off = rnd.uniform(-40, 50)
    add(f'<g clip-path="url(#{cid})"><path d="{smooth([(x + off + rnd.uniform(-4, 4), y) for x, y in trunk])}" stroke="{G3}" stroke-width="{f(rnd.uniform(.7, 1.6))}" fill="none" stroke-dasharray="{rnd.randint(20, 70)} {rnd.randint(8, 30)}"/></g>')
for y in (700, 800, 905, 990):  # cherry bark's horizontal lenticels
    add(f'<g clip-path="url(#{cid})"><path d="M{f(60 + (1000 - y) * .1)} {y} h{f(rnd.uniform(40, 70))}" stroke="{G2}" stroke-width="2.4"/></g>')
add(f'<ellipse cx="150" cy="760" rx="10" ry="16" fill="none" stroke="{G2}" stroke-width="1.4"/>')
tips = []
limb(210, 450, -1.05, 170, 40, 6, tips)
limb(200, 470, -.42, 210, 30, 6, tips)
limb(196, 520, .05, 180, 20, 5, tips)
limb(180, 470, -1.8, 120, 18, 4, tips)
strands = [(x, y) for x, y in tips if x > 260 and y < 560]  # weeping strands from the outer limbs
rnd.shuffle(strands)
for x, y in strands[:34]:
    L = rnd.uniform(70, 230)
    pts = [(x, y), (x + rnd.uniform(-6, 10), y + L * .35), (x + rnd.uniform(-4, 16), y + L * .7), (x + rnd.uniform(0, 20), y + L)]
    line(pts, w=1, op=.9, amp=1)
    steps = int(L / 11)
    for t in range(1, steps):
        q = t / steps
        bx, by = x + (pts[-1][0] - x) * q * q + rnd.uniform(-2.5, 2.5), y + L * q
        s = rnd.uniform(2.4, 4.2) * (1.1 - q * .5)
        add(f'<use href="#bl" x="{f(bx - s)}" y="{f(by - s)}" width="{f(s * 2)}" height="{f(s * 2)}" color="{rnd.choice([RED, RED, RED_L, RED_D])}"/>')
clumps = [(x, y) for x, y in tips if y < 600]
rnd.shuffle(clumps)
for x, y in clumps[: int(len(clumps) * .38)]:
    bloom_mass(x, y, rnd.uniform(16, 30), rnd.uniform(9, 16), rnd.randint(22, 40))

# ---------------------------------------------------------------- foreground: ink banks, red azaleas, grass
for bank, ang in (([(-10, 930), (120, 900), (260, 930), (420, 980), (560, 1040), (620, 1090), (-10, 1090)], 70),
                  ([(1930, 950), (1800, 930), (1640, 960), (1500, 1010), (1400, 1090), (1930, 1090)], 110)):
    d = smooth(wobble(bank, 4)[:-1]) + f" L{bank[-1][0]} {bank[-1][1]}Z"
    add(f'<path d="{d}" fill="{G4}" stroke="{INK}" stroke-width="1.6"/>')
    hatch(clip(d), min(p[0] for p in bank), 880, max(p[0] for p in bank), 1090, ang, 5, w=.9, op=.6)
for cx_, cy_, rx, ry in ((70, 960, 120, 56), (250, 1010, 140, 60), (130, 1060, 160, 50), (1820, 990, 130, 54), (1680, 1040, 150, 52), (1880, 1065, 110, 40)):
    body = [(cx_ + math.cos(t) * rx * rnd.uniform(.8, 1.1), cy_ + math.sin(t) * ry * rnd.uniform(.8, 1.1)) for t in [i * math.tau / 13 for i in range(13)]]
    d = smooth(body, True)
    add(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="1.4"/>')
    sc = clip(d)
    add(f'<g clip-path="url(#{sc})">' + "".join(f'<path d="M{f(x)} {f(y)} q4 -7 9 -2" stroke="{G3}" stroke-width="1.1" fill="none"/>' for x, y in [(cx_ + rnd.uniform(-rx, rx), cy_ + rnd.uniform(-ry, ry)) for _ in range(int(rx * ry * .03))]) + "</g>")
    for _ in range(int(rx * ry * .012)):
        a, dd = rnd.uniform(math.pi, math.tau), rnd.random() ** .5
        x, y = cx_ + math.cos(a) * rx * dd * .9, cy_ + math.sin(a) * ry * dd * .9
        s = rnd.uniform(2.6, 4.4)
        add(f'<use href="#bl" x="{f(x - s)}" y="{f(y - s)}" width="{f(s * 2)}" height="{f(s * 2)}" color="{rnd.choice([RED, RED_L])}"/>')
for base_x, span in ((380, 260), (1380, 220)):
    for _ in range(70):
        x = base_x + rnd.uniform(0, span)
        h, lean = rnd.uniform(16, 52), rnd.uniform(-12, 12)
        line([(x, 1084), (x + lean * .4, 1084 - h * .5), (x + lean, 1084 - h)], w=1.1, op=.9, amp=.4)

# ---------------------------------------------------------------- petals drifting from the tree toward the road
for _ in range(120):
    x, y = 260 + abs(rnd.gauss(0, 520)), rnd.uniform(380, 1060)
    if x > 1700:
        continue
    s = rnd.uniform(2.6, 5)
    add(f'<use href="#pt" x="{f(x - s)}" y="{f(y - s * .66)}" width="{f(s * 2)}" height="{f(s * 1.33)}" color="{rnd.choice([RED, RED_L, RED_XL])}" transform="rotate({rnd.randint(0, 180)} {f(x)} {f(y)})"/>')

add("</g>")
# ---------------------------------------------------------------- the paper itself: grain and fibres over everything
add(f'<rect width="{W}" height="{H}" filter="url(#paper)" opacity=".5" style="mix-blend-mode:multiply"/>')
add(f'<rect width="{W}" height="{H}" filter="url(#fibres)" opacity=".08" style="mix-blend-mode:screen"/>')
add("</svg>")
print("\n".join(out))
