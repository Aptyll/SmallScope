# The scene painter: a whole frame, planned as big shapes of dark and light before any pixel of
# detail, painted at 1x on the game's own grid, and read back the way a stranger's eye reads it.
# The procedure is .claude/skills/art/scenes.md; this file is its three commands and its brushes.
#
#   python3 app/art/scene.py plan  W/gate.py --out W/gate     # every PLANS entry as a thumbnail: pick one
#   python3 app/art/scene.py paint W/gate.py --out W/gate     # frame.png (1x), frame-2x.png, read.png
#   python3 app/art/scene.py read  any.png [--at 1] [--focus x,y,r] [--out read.png]   # any picture at all
#
# A scene file holds:
#   SIZE  = (640, 360)              world px. The game's screen shows 320x180 of them at the resting zoom
#   FOCUS = (385, 200, 45)          where the eye must land first: x, y, radius
#   PLANS = {'A LONG ROAD': [(value, [(x, y), ...]), ...]}    each a stack of flat shapes, back to
#                                   front, value 0 (black) to 4 (white); the first covers the frame
#   PLAN  = 'A LONG ROAD'           the one picked: `read` measures how much of it the paint kept
#   def paint(): return Scene       the picture
#
# A pixel is a material and a tone (a step on the material's ramp), and apart from both the light
# that falls on it. So a wall is painted once, in its own colours, and the hour is laid over it as
# shapes: `light` puts a mask in full light, `shade` in shadow, and the KEY turns those steps into
# colour. That is what keeps one light over the whole frame.
import argparse, importlib.util, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import GAME, _hex

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Ramps for a frame, dark to light. Big surfaces need more steps than a sprite does, so snow and
# rock are longer here than in GAME; their colours are the game's daylight, and the KEY does the rest.
RAMPS = {
    'snow':  ['#7f97b8', '#a3b8d2', '#c3d3e6', '#dde8f3', '#f2f7fc', '#ffffff'],
    'rock':  ['#23283a', '#363d52', '#4c556c', '#667189', '#838ea4', '#a5afc0'],
    'stone': ['#2b3040', '#3f4658', '#565f73', '#6f7990', '#8b95a9', '#abb4c3'],
    'sand':  ['#3a3038', '#5b4a4a', '#7e6a5e', '#a18b75', '#c2ad90', '#dfceb0'],     # warm cut stone: the built thing apart from the rock
    'ice':   GAME['ice'], 'wood': GAME['wood'], 'iron': GAME['iron'], 'pine': GAME['pine'], 'brass': GAME['brass'],
}

# A key is the hour as five steps of light, deep shade to full light: each multiplies the daylight
# colour. Shade is never grey: it leans to the sky's colour, light to the sun's, and the wider the
# two stand apart the more the light reads as light. `air` is the colour far things fade into.
KEYS = {
    'last light': {'steps': [(.20, .22, .50), (.36, .41, .76), (.52, .54, .88), (.98, .74, .60), (1.12, .95, .70)], 'air': (150, 122, 178)},
    'noon':       {'steps': [(.44, .50, .74), (.62, .70, .92), (.80, .86, 1.0), (1.0, 1.0, 1.0), (1.05, 1.03, .99)], 'air': (196, 214, 236)},
    'blue night': {'steps': [(.10, .13, .30), (.18, .24, .50), (.29, .38, .70), (.80, .62, .48), (1.10, .86, .58)], 'air': (44, 62, 122)},
}
DEEP, SHADE, HALF, WARM, LIT = range(5)


def noise(w, h, sx, sy, rng):
    """Smooth value noise 0..1, one bump about sx by sy px."""
    gw, gh = int(w / sx) + 3, int(h / sy) + 3
    im = Image.fromarray((rng.random((gh, gw)) * 255).astype(np.uint8))
    a = np.asarray(im.resize((int(gw * sx), int(gh * sy)), Image.BICUBIC))[int(sy / 2):, int(sx / 2):][:h, :w]
    return a.astype(np.float32) / 255


class Scene:
    def __init__(s, w, h, key='last light', seed=1):
        s.w, s.h, s.key = w, h, KEYS[key] if isinstance(key, str) else key
        s.rng = np.random.default_rng(seed)
        s.names, s.ramp = [], []
        for n, r in RAMPS.items():
            s.names.append(n); s.ramp.append(np.array([_hex(c) for c in r], np.float32))
        s.mat = np.zeros((h, w), np.int16)            # index into names; -1 is a pasted sprite's own colour
        s.tone = np.zeros((h, w), np.float32)
        s.lum = np.full((h, w), SHADE, np.float32)    # the step of light on it
        s.far = np.zeros((h, w), np.float32)          # 0 near .. 1 lost in the air
        s.own = np.zeros((h, w, 3), np.float32)
        s.yy, s.xx = np.mgrid[0:h, 0:w]

    def save(s): return [a.copy() for a in (s.mat, s.tone, s.lum, s.own, s.far)]

    def restore(s, kept, m):
        """Put back what `save` held inside m: how a thing painted later still stands behind an
        earlier one, and how a hole is cut (an arch, a window)."""
        for a, k in zip((s.mat, s.tone, s.lum, s.own, s.far), kept): a[m] = k[m]

    def crop(s, x, y, w, h):
        """Cut the frame out of a bigger canvas: paint cliffs and forests past the edge, then crop."""
        for n in ('mat', 'tone', 'lum', 'far', 'own'): setattr(s, n, getattr(s, n)[y:y + h, x:x + w])
        s.w, s.h = w, h; s.yy, s.xx = np.mgrid[0:h, 0:w]
        return s

    # ---------------------------------------------------------------- masks
    def poly(s, pts):
        im = Image.new('1', (s.w, s.h)); ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=1)
        return np.asarray(im).copy()

    def rough(s, pts, amp=3, step=9):
        """The same shape with a broken edge, for anything nobody cut: cliffs, drifts, ice."""
        out = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            L = math.hypot(x1 - x0, y1 - y0); n = max(1, int(L / step))
            nx, ny = (y1 - y0) / max(L, 1), -(x1 - x0) / max(L, 1)
            for i in range(n):
                t = (i + (s.rng.random() * .6 if i else 0)) / n; k = (s.rng.random() * 2 - 1) * amp if i else 0
                out.append((x0 + (x1 - x0) * t + nx * k, y0 + (y1 - y0) * t + ny * k))
        return s.poly(out)

    @staticmethod
    def shift(m, dx, dy):
        o = np.zeros_like(m); h, w = m.shape
        o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
        return o

    def edge(s, m, dx, dy):
        """The pixels of m whose neighbour that way is not m. The frame's own border is no edge."""
        p = np.pad(m, 1, 'edge'); return m & ~p[1 + dy:1 + dy + s.h, 1 + dx:1 + dx + s.w]

    def fill(s, m, mat, tone, lum=None, far=0):
        s.mat[m] = s.names.index(mat); s.tone[m] = tone[m] if isinstance(tone, np.ndarray) else tone
        if lum is not None: s.lum[m] = lum
        s.far[m] = far                                 # what is painted over the distance is not in it
        return m

    # ---------------------------------------------------------------- masses
    def raise_(s, plan, H, top=('snow', 3), face=('rock', 2), lum=None, far=0, lit=0):
        """Stand a shape up: `plan` is its footprint, H its height. In the game's camera you see its
        top, drawn H px up the screen, and under it the walls that face you. Returns top, face and
        how far down the face each pixel is. `lit` (-1 left, 1 right) turns the light that way."""
        t = s.shift(plan, 0, -H); f = np.zeros_like(plan)
        for k in range(H + 1): f |= s.shift(plan, 0, -k)
        f &= ~t
        v = np.zeros((s.h, s.w), np.int32)
        run = np.full(s.w, 999)
        for y in range(s.h):
            run = np.where(f[y], np.where(run == 999, 0, run + 1), 999); v[y] = run
        # a column cut off by the frame's top has no top edge in view: count from its foot instead
        for x in np.nonzero(f[0])[0]:
            e = 0
            while e < s.h and f[e, x]: e += 1
            v[:e, x] += max(0, H - e)
        foot = np.where(plan.any(0), s.h - 1 - plan[::-1].argmax(0), 0).astype(np.float32)
        pad = np.pad(foot, 6, 'edge'); sl = (pad[12:] - pad[:-12]) / 12
        nx = -sl / np.sqrt(1 + sl * sl)
        s.fill(t, *top, lum=lum, far=far); s.fill(f, *face, lum=lum, far=far)
        s.tone[f] += (np.broadcast_to(nx, (s.h, s.w))[f] * lit * 1.4)
        return t, f, v

    # ---------------------------------------------------------------- surfaces
    def masonry(s, m, v, course=8, block=17, wear=.5, u0=0):
        """Cut stone. Most of the wall rests: seams and odd blocks gather in patches (`wear`)."""
        r = v // course; busy = noise(s.w, s.h, 46, 30, s.rng)
        off = s.rng.integers(0, block, 400); u = s.xx + u0 + off[np.clip(r, 0, 399)]
        b = u // block; hsh = ((b * 7919 + r * 104729) % 997) / 997.
        on = busy > 1 - wear
        d = np.where(hsh > .86, 1, np.where(hsh < .16, -1, 0)) * on
        s.tone[m] += d[m]
        seam = ((v % course) == course - 1) | ((u % block) == 0)
        lit = ((v % course) == 0) & ((u % block) > 1)
        s.tone[m & seam & (busy > 1 - wear * 1.15)] -= 1
        s.tone[m & lit & on & (hsh > .55)] += 1

    def crag(s, m, size=16, lean=.45, hard=1.0):
        """Broken rock: cells, each cut by one ridge into a plane that catches light and one that does not."""
        gw, gh = size, int(size * 1.5); nx, ny = s.w // gw + 3, s.h // gh + 3
        jx, jy, hs = s.rng.random((ny, nx)), s.rng.random((ny, nx)), s.rng.random((ny, nx))
        best = np.full((s.h, s.w), 1e9); sec = best.copy(); bx = np.zeros_like(best); by = bx.copy(); hh = bx.copy()
        X = s.xx + s.yy * lean
        cx, cy = (X // gw).astype(int), s.yy // gh
        nx2 = int(X.max() // gw) + 3
        jx, jy, hs = s.rng.random((ny, nx2)), s.rng.random((ny, nx2)), s.rng.random((ny, nx2))
        for oy in (-1, 0, 1):
            for ox in (-1, 0, 1):
                ix, iy = np.clip(cx + ox, 0, nx2 - 1), np.clip(cy + oy, 0, ny - 1)
                px, py = (cx + ox + jx[iy, ix]) * gw, (cy + oy + jy[iy, ix]) * gh
                dx, dy = X - px, (s.yy - py); d = np.hypot(dx, dy * .62)
                n = d < best
                sec = np.where(n, best, np.minimum(sec, d)); best = np.where(n, d, best)
                bx = np.where(n, dx, bx); by = np.where(n, dy, by); hh = np.where(n, hs[iy, ix], hh)
        plane = (bx * .9 + by * .5) < (hh - .5) * size * .7
        s.tone[m] += ((np.where(plane, .7, -.6) + (hh - .5) * 1.1) * hard)[m]
        s.tone[m & (sec - best < .9) & ~plane] -= .8
        s.tone[m & s.edge(plane, 1, 0) & (hh > .5)] += .8

    def drift(s, m, base=3, sx=90, sy=26, amp=1.0, crest=.35):
        """Lying snow: long low shapes, soft on one side with a thin lit crest on the other."""
        n = noise(s.w, s.h, sx, sy, s.rng) * .72 + noise(s.w, s.h, sx / 3, sy / 3, s.rng) * .28
        t = np.where(n > .60, 1, np.where(n < .40, -1, 0))
        s.tone[m] = base + (t * amp)[m]
        up = s.edge(n > .60, 0, -1) & (noise(s.w, s.h, 22, 9, s.rng) < crest + .15)
        s.tone[m & up] += 1

    def cut(s, v, course=8, block=17):
        """Coordinates that move a whole block at a time: light with its edge on these steps down the
        joints of a wall instead of lying over it like a stain. Returns (x, v)."""
        r = v // course; o = (r * 7919 % 13) * block // 13
        return (s.xx + o) // block * block - o + block // 2, r * course + course // 2

    def snowcap(s, f, v, depth=4, tone=3, mat='snow', gaps=.35):
        """Snow lying over a wall's top edge and hanging down its face, thick here and gone there."""
        n = noise(s.w, 1, 13, 1, s.rng)[0] * .7 + noise(s.w, 1, 4, 1, s.rng)[0] * .3
        d = np.maximum(0, (n - gaps) / (1 - gaps)) * depth * 1.8
        m = f & (v < d[None, :])
        s.fill(m, mat, tone); s.tone[m & s.edge(m, 0, 1)] -= 1
        return m

    def icicles(s, x0, x1, y, n, long=14, lum=None):
        for x in np.sort(s.rng.integers(x0, x1, n)):
            L = int(long * (.35 + .65 * s.rng.random() ** 1.5)); w = 2 if L > long * .55 else 1
            for k in range(L):
                ww = w if k < L * .55 else 1
                for i in range(ww):
                    if 0 <= y + k < s.h and x + i < s.w:
                        s.mat[y + k, x + i] = s.names.index('ice'); s.tone[y + k, x + i] = 4 if i == 0 else 2
                        if lum is not None: s.lum[y + k, x + i] = lum

    # ---------------------------------------------------------------- the game's own sprites
    def sprite(s, im, x, y, lum=None, far=0, rim=None, rim_side=0, foot=None, dark=0):
        """Paste a sprite cut from the game with its foot at (x, y). It takes the light at its feet, or
        `lum`. rim: the step of light that catches its top edge (and one side: -1 left, 1 right).
        Returns its mask."""
        a = np.asarray((Image.open(im) if isinstance(im, str) else im).convert('RGBA'))
        h, w = a.shape[:2]; fx, fy = foot or (w // 2, h)
        x0, y0 = int(round(x)) - fx, int(round(y)) - fy
        m = np.zeros((s.h, s.w), bool)
        X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(s.w, x0 + w), min(s.h, y0 + h)
        if X0 >= X1 or Y0 >= Y1: return m
        c = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; m[Y0:Y1, X0:X1] = c[..., 3] > 127
        if lum is None: lum = s.lum[min(s.h - 1, max(0, int(y))), min(s.w - 1, max(0, int(x)))]
        s.own[Y0:Y1, X0:X1][c[..., 3] > 127] = c[..., :3][c[..., 3] > 127]
        s.mat[m] = -1; s.lum[m] = lum - dark; s.far[m] = far
        if rim is not None:                            # just inside the outline: on bright ground the ink is what reads
            core = m & s.shift(m, 1, 0) & s.shift(m, -1, 0) & s.shift(m, 0, 1) & s.shift(m, 0, -1)
            r = s.edge(core, 0, -1)
            if rim_side: r |= s.edge(core, rim_side, 0)
            s.own[r] = s.own[r] * .6 + 85; s.lum[r] = rim
        return m

    # ---------------------------------------------------------------- light
    def light(s, m, step=LIT): s.lum[m] = np.maximum(s.lum[m], step)
    def shade(s, m, step=SHADE): s.lum[m] = np.minimum(s.lum[m], step)

    def cast(s, m, foot_y, src, reach=1.6, step=SHADE, only=None):
        """The shadow of a standing mask on the ground: laid away from the light at src, as long as
        the thing is tall times `reach`. Paint it before the thing itself."""
        cx = np.nonzero(m)[1].mean() if m.any() else 0
        ys, xs = np.nonzero(m | s.shift(m, 1, 0) | s.shift(m, -1, 0))   # a hair wide: the gap between two legs is not a slot of light
        if not len(ys): return
        dx = 0; dx, dy = cx - src[0], foot_y - src[1]; L = math.hypot(dx, dy); dx, dy = dx / L, dy / L
        o = np.zeros_like(m)
        up = foot_y - ys
        for k in np.arange(0, 1, .5 / max(1, reach)):   # close enough together to leave no holes
            X = np.round(xs + dx * (up + k) * reach).astype(int); Y = np.round(foot_y - 1 + dy * (up + k) * reach).astype(int)
            g = (X >= 0) & (X < s.w) & (Y >= 0) & (Y < s.h); o[Y[g], X[g]] = True
        if only is not None: o &= only
        s.shade(o, step)

    def beam(s, near, far, soft=5, wave=4, fade=((LIT, .45), (WARM, 1.0)), only=None):
        """A beam lying on the ground: from the opening `near` ((x0, y), (x1, y)) to its far end
        `far`, the same two corners. Its edges ride over the drifts (`wave`), it has a half-lit
        border that widens with distance (`soft`), and it dims by steps: fade = (light, up to how
        far along it), each step's end broken by the snow, never ruled across. Returns the beam."""
        (ax, ay), (bx, by) = near; (cx, cy), (dx, dy) = far
        t = (s.yy + .5 - ay) / max(1, cy - ay)
        n = (noise(s.w, s.h, 70, 13, s.rng) - .5) * 2 * wave * np.clip(t * 2.5, 0, 1)
        l, r = ax + (cx - ax) * t + n, bx + (dx - bx) * t + n
        on = (t >= 0) if only is None else (t >= 0) & only
        pen = soft * np.clip(t, 0, 1)
        full = on & (s.xx >= l + pen) & (s.xx < r - pen); s.light(on & (s.xx >= l - pen) & (s.xx < r + pen), HALF)
        tt = t + (noise(s.w, s.h, 40, 60, s.rng) - .5) * .12 + ((s.xx - (l + r) / 2) / np.maximum(1, r - l)) ** 2 * .7
        for step, end in sorted(fade, key=lambda f: -f[1]): s.lum[full & ((tt < end) | (end >= 1))] = step
        return full

    def motes(s, m, n, mat='snow', tone=5, lum=LIT):
        ys, xs = np.nonzero(m)
        for i in s.rng.integers(0, len(ys), n):
            s.mat[ys[i], xs[i]] = s.names.index(mat); s.tone[ys[i], xs[i]] = tone; s.lum[ys[i], xs[i]] = lum

    # ---------------------------------------------------------------- out
    def image(s, colours=56, keep=(), small=20):
        """The frame. Every colour is then drawn from one palette of `colours` (and up to `small` more), so nothing in it
        belongs to another picture; `keep` are colours that must survive (an accent)."""
        rgb = np.zeros((s.h, s.w, 3), np.float32)
        for i, r in enumerate(s.ramp):
            m = s.mat == i
            rgb[m] = r[np.clip(np.floor(s.tone[m] + .5), 0, len(r) - 1).astype(int)]
        m = s.mat == -1; rgb[m] = s.own[m]
        st = np.array(s.key['steps'], np.float32)[np.clip(np.round(s.lum), 0, 4).astype(int)]
        rgb = rgb * st
        f = np.round(np.clip(s.far, 0, 1) * 8)[..., None] / 8
        rgb = np.clip(rgb * (1 - f) + np.array(s.key['air'], np.float32) * f, 0, 255).astype(np.uint8)
        im = Image.fromarray(rgb)
        if not colours: return im
        pal = im.quantize(colours, method=Image.MEDIANCUT, kmeans=3, dither=Image.NONE).getpalette()[:colours * 3]
        P = np.array(pal, np.float32).reshape(-1, 3)
        if keep: P = np.vstack([P, np.array([_hex(c) for c in keep], np.float32)])
        flat, inv, cnt = np.unique(rgb.reshape(-1, 3), axis=0, return_inverse=True, return_counts=True)
        W = np.array([.55, .77, .33])
        # a small bright thing (a scarf, a lamp) is too few pixels to win a place in the palette, and
        # it is what the eye came for: give a place to each colour left furthest from any in it
        F = flat.astype(np.float32); far = np.min([(((F - p) * W) ** 2).sum(1) for p in P], 0)
        for _ in range(small):
            i = int(np.argmax(np.where(cnt >= 3, far, 0)))
            if far[i] < 120: break
            P = np.vstack([P, F[i:i + 1]]); far = np.minimum(far, (((F - F[i]) * W) ** 2).sum(1))
        near = np.array([np.argmin((((P - c) * W) ** 2).sum(1)) for c in flat.astype(np.float32)])
        return Image.fromarray(P[near][inv.reshape(-1)].reshape(s.h, s.w, 3).astype(np.uint8))


# ==================================================================== reading a frame back
VALS = [(20, 20, 28), (74, 76, 92), (128, 130, 146), (186, 188, 200), (246, 246, 250)]


def grey(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    return a @ np.array([.2126, .7152, .0722], np.float32)


def small(a, k):
    h, w = a.shape[0] // k * k, a.shape[1] // k * k
    return a[:h, :w].reshape(h // k, k, w // k, k, *a.shape[2:]).mean((1, 3))


def blur(a, r):
    """A box blur run twice, edges held: plenty for a squint."""
    for _ in range(2):
        for ax in (0, 1):
            p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)], 'edge'); c = p.cumsum(ax, dtype=np.float64)
            a = (np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
    return a


def pull(im):
    """Where the eye is pulled, 0..1 at a quarter size: how far each place stands apart from what is
    round it in light and in colour, at three sizes. A sum of contrasts, not a model of taste."""
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    a = small(a, 4)
    L = a @ np.array([.2126, .7152, .0722]); R = a[..., 0] - a[..., 1]; B = a[..., 2] - (a[..., 0] + a[..., 1]) / 2
    out = 0
    n = min(L.shape)
    for c, w in ((L, 1.0), (R, 1.2), (B, .8)):
        for lo, hi in ((.012, .10), (.03, .2), (.06, .35)):
            out = out + w * np.abs(blur(c, max(1, int(n * lo))) - blur(c, max(2, int(n * hi))))
    out = blur(out, max(1, int(n * .02)))
    return out / out.max()


def read(im, focus=None, plan=None):
    """What the frame does, as numbers. None of them says it is good: each finds one plain fault."""
    g = grey(im); h, w = g.shape; q = blur(g, max(2, h // 60))
    share = [(q < 70).mean(), ((q >= 70) & (q < 150)).mean(), (q >= 150).mean()]
    lo, hi = np.percentile(q, [3, 97])
    d = {'dark': share[0], 'mid': share[1], 'light': share[2], 'range': (hi - lo) / 255}
    a = np.asarray(im.convert('RGB')).astype(np.float32); warm = (a[..., 0] - a[..., 2])
    d['warm'] = (warm > 12).mean()
    # busy: how much of the frame carries fine detail
    e = np.abs(np.diff(g, axis=1))[:-1] + np.abs(np.diff(g, axis=0))[:, :-1]
    d['busy'] = (blur(e, 4) > 14).mean()
    P = pull(im); py, px = np.unravel_index(P.argmax(), P.shape); d['eye'] = (int(px) * 4 + 2, int(py) * 4 + 2)
    if focus:
        x, y, r = focus; yy, xx = np.mgrid[0:P.shape[0], 0:P.shape[1]]; m = np.hypot(xx * 4 - x, yy * 4 - y) < r
        out = np.hypot(xx * 4 - x, yy * 4 - y) > r * 1.8
        d['focus'] = float(P[m].max() / max(1e-6, P[out].max()))   # over 1: nothing outside pulls harder
        ry, rx = np.unravel_index(np.where(out, P, 0).argmax(), P.shape); d['rival'] = (int(rx) * 4 + 2, int(ry) * 4 + 2)
    if plan is not None:
        p = blur(plan.astype(np.float32), 6)[::8, ::8].ravel(); f = blur(g, 6)[::8, ::8].ravel()
        d['plan'] = float(np.corrcoef(p, f)[0, 1])
    return d, P


def faults(d):
    out = []
    if d['range'] < .45: out.append('FLAT: the lights and darks sit close together. Push one big shape darker or one lighter')
    big = max(d['dark'], d['mid'], d['light'])
    if big > .82: out.append('ONE VALUE: %d%% of the frame is the same %s. Give it a second big shape' % (big * 100, max(('dark', 'mid', 'light'), key=lambda k: d[k])))
    if min(sorted([d['dark'], d['mid'], d['light']])[1:]) < .06: out.append('NO SECOND MASS: only one of dark, mid and light covers ground')
    if d['warm'] < .004 or d['warm'] > .996: out.append('ONE TEMPERATURE: nothing warm against the cool, or nothing cool against the warm')
    if d['busy'] > .62: out.append('NO REST: %d%% of the frame is fine detail. Quiet the parts that are not the focus' % (d['busy'] * 100))
    if 'focus' in d and d['focus'] < 1: out.append('WRONG STAR: the place at %d,%d pulls harder than the focus (%.2f). Quiet it, or light the focus' % (*d['rival'], d['focus']))
    if 'plan' in d and d['plan'] < .7: out.append('PLAN LOST: the paint only half follows the plan (%.2f)' % d['plan'])
    return out


def plan_grey(shapes, w, h):
    im = Image.new('L', (w, h)); g = ImageDraw.Draw(im)
    for i, (v, pts) in enumerate(shapes):
        c = int(np.interp(v, range(5), [c[1] for c in VALS]))
        if i == 0 and not pts: g.rectangle([0, 0, w, h], fill=c)
        else: g.polygon([(float(x), float(y)) for x, y in pts], fill=c)
    return im


def label(g, x, y, t, col='#cfd6e6'): g.text((x, y), t, fill=col, font=ImageFont.load_default(13))


def sheet(im, d, P, focus=None, plan=None):
    """Four panels: the frame small, its values in five flat steps, the squint, where the eye goes."""
    w, h = im.size; k = max(1, math.ceil(w / 640)); W, H = w // k, h // k
    s = im.resize((W, H), Image.BOX) if k > 1 else im.convert('RGB')
    g = blur(grey(s), 1); val = np.array(VALS, np.uint8)[np.digitize(g, [44, 88, 140, 200])]
    sq = s.resize((max(1, W // 24), max(1, H // 24)), Image.BOX).resize((W, H), Image.BICUBIC)
    heat = np.asarray(Image.fromarray((P * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32)[..., None] / 255
    base = np.repeat(grey(s)[..., None], 3, 2) * .45; ht = Image.fromarray(np.clip(base * (1 - heat) + np.array([255, 120, 40]) * heat ** 1.5, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(ht)
    if focus:
        x, y, r = [v / k for v in focus]; dr.ellipse([x - r, y - r, x + r, y + r], outline='#8ff0ff', width=2)
    ex, ey = d['eye'][0] / k, d['eye'][1] / k; dr.line([ex - 7, ey, ex + 7, ey], fill='#fff', width=2); dr.line([ex, ey - 7, ex, ey + 7], fill='#fff', width=2)
    pans = [('FRAME', s), ('VALUES', Image.fromarray(val)), ('SQUINT', sq), ('EYE: white cross is where it lands, ring is the focus', ht)]
    if plan is not None: pans.append(('PLAN', plan.convert('RGB').resize((W, H), 0)))
    fl = faults(d); rows = (len(pans) + 1) // 2
    S = Image.new('RGB', (W * 2 + 24, rows * (H + 26) + 34 + 18 * max(1, len(fl))), '#14161d'); g = ImageDraw.Draw(S)
    for i, (t, p) in enumerate(pans):
        x, y = 8 + (i % 2) * (W + 8), 4 + (i // 2) * (H + 26); label(g, x, y + 2, t); S.paste(p, (x, y + 20))
    y = rows * (H + 26) + 8
    label(g, 8, y, '  '.join('%s %.2f' % (n, v) for n, v in d.items() if not isinstance(v, tuple)))
    for i, t in enumerate(fl or ['no plain fault found: now ask a reader who has not seen the brief']): label(g, 8, y + 18 * (i + 1), t, '#ffb070' if fl else '#9be0a0')
    return S


def load(path):
    sys.path.insert(0, os.path.dirname(os.path.abspath(path)))
    sp = importlib.util.spec_from_file_location('scene_file', path); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['plan', 'paint', 'read']); ap.add_argument('file')
    ap.add_argument('--out'); ap.add_argument('--focus'); ap.add_argument('--at', type=int, default=1, help='screen px a world px in the picture read')
    A = ap.parse_args()
    if A.cmd == 'read':
        im = Image.open(A.file).convert('RGB')
        if A.at > 1: im = im.resize((im.width // A.at, im.height // A.at), 0)
        fo = tuple(float(v) / A.at for v in A.focus.split(',')) if A.focus else None
        d, P = read(im, fo); out = A.out or os.path.splitext(A.file)[0] + '-read.png'
        sheet(im, d, P, fo).save(out)
    else:
        M = load(A.file); w, h = M.SIZE; os.makedirs(A.out or '.', exist_ok=True); fo = getattr(M, 'FOCUS', None)
        if A.cmd == 'plan':
            n = len(M.PLANS); tw, th = w // 2, h // 2; cols = min(3, n)
            S = Image.new('RGB', (cols * (tw + 8) + 8, ((n + cols - 1) // cols) * (th + 26) + 8), '#14161d'); g = ImageDraw.Draw(S)
            for i, (name, sh) in enumerate(M.PLANS.items()):
                x, y = 8 + (i % cols) * (tw + 8), 4 + (i // cols) * (th + 26); label(g, x, y + 2, name); S.paste(plan_grey(sh, w, h).resize((tw, th), Image.BOX).convert('RGB'), (x, y + 20))
            out = os.path.join(A.out or '.', 'plans.png'); S.save(out); print(out); return
        im = M.paint(); im = im.image() if hasattr(im, 'lum') else im
        pg = plan_grey(M.PLANS[M.PLAN], w, h) if hasattr(M, 'PLAN') else None
        d, P = read(im, fo, np.asarray(pg) if pg else None)
        im.save(os.path.join(A.out, 'frame.png')); im.resize((w * 2, h * 2), 0).save(os.path.join(A.out, 'frame-2x.png'))
        out = os.path.join(A.out, 'read.png'); sheet(im, d, P, fo, pg).save(out)
    print(out); print('  '.join('%s %s' % (n, v if isinstance(v, tuple) else round(float(v), 2)) for n, v in d.items()))
    for t in faults(d): print('  ' + t)


if __name__ == '__main__':
    main()
