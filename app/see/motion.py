# Read a moment: what moved, when, where to, and how it would feel, out of its frames.
#   python3 app/see/motion.py <frames dir | x.gif | x.mp4 | x.webm> --out W [--vs <the same>]
#       [--fps 60] [--px N] [--at MS] [--from S --to S] [--name TEXT]
# see.js --film writes the frames and calls this itself, with the sim's own log beside them
# (bodies, hits, sounds). Any other game, a concept page or a finished Short comes in as a
# folder of PNGs, a GIF or a video: then there is no log, and the pixels say it all.
#   --px N   the picture's px per art px, so it is read on its own grid (a video at 4 px: 4)
#   --at MS  when the press or the event is, for a film that has no log
# Out (none longer than an eye takes whole; docs/dev/see.md says how to look):
#   moments.png  up to 8 frames, picked where the picture changed, stamped in ms
#   trail.png    the whole moment in one still: where it went, coloured by when
#   beat.png     the timing: how much is on show, how much changes, hits, sounds, speeds
#   alive.png    (a place left alone) what moves in it and what is dead still
#   vs.png       (--vs) today over new at the same milliseconds
#   moment.gif   for a person; a reader's eye gets one frame of it
#   motion.json  every number, and the frames behind it
# These are measurements, not a verdict: LOOK marks what usually reads as a fault.
import argparse, glob, json, math, os, shutil, subprocess, sys
import numpy as np
from PIL import Image, ImageSequence
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media'))
from look import glyphs, rgb

EYE_W, EYE_H = 1280, 720
INK, PAPER, GOLD, DIM = '#12161f', '#e8eef8', '#f2cc6a', '#5d6b85'
FIGHT = 6  # more frames with a hit than this is a fight, not a blow: told as one
CLOSE = 10  # px: two small bodies nearer than this cover each other
RAMP = ['#3f6bff', '#25c4e8', '#4fe07a', '#ffd84a', '#ff8a2e', '#ff3b5c']  # first to last

# ---- the film ------------------------------------------------------------------------

class Film: pass

def ffmpeg():
    exe = shutil.which('ffmpeg')
    if exe: return exe
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()

def video(src, A):
    # raw RGB off ffmpeg at the film's own size, or a px per art px
    cut = (['-ss', str(A.t0)] if A.t0 else []) + (['-t', str(A.t1 - A.t0)] if A.t1 else [])
    probe = subprocess.run([ffmpeg(), '-i', src], capture_output=True, text=True).stderr
    line = next((l for l in probe.split('\n') if 'Video:' in l), None)
    if not line: raise SystemExit('motion: no picture in ' + src)
    w, h = next(tuple(map(int, t.split('x'))) for t in line.replace(',', ' ').split() if t.count('x') == 1 and all(p.isdigit() and int(p) > 8 for p in t.split('x')))
    fps = next((float(a) for a, b in zip(line.split(), line.split()[1:]) if b.startswith('fps')), 30.0)
    k = A.px or max(1, math.ceil(max(w, h) / 640))  # a video is lossy: measured small, noise averages out
    w2, h2 = w // k, h // k
    raw = subprocess.run([ffmpeg(), '-loglevel', 'error', *cut, '-i', src, '-fps_mode', 'passthrough', '-vf', f'scale={w2}:{h2}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8)
    return F[:len(F) // (w2 * h2 * 3) * (w2 * h2 * 3)].reshape(-1, h2, w2, 3), fps

def load(src, A, bare=False):
    f = Film(); f.log = None; f.lossy = False; f.src = src
    if os.path.isdir(src):
        files = sorted(glob.glob(os.path.join(src, '*.png')))
        if os.path.exists(os.path.join(src, 'log.json')): f.log = json.load(open(os.path.join(src, 'log.json')))
        ims = [np.asarray(Image.open(p).convert('RGB')) for p in files]
        fps = f.log['fps'] if f.log else A.fps
        f.ms = np.arange(len(ims)) * 1000.0 / fps
    elif src.lower().endswith(('.gif', '.apng', '.webp')):
        ims, t, f.ms = [], 0, []
        for fr in ImageSequence.Iterator(Image.open(src)):
            f.ms.append(t); t += fr.info.get('duration', 100) or 100
            ims.append(np.asarray(fr.convert('RGB')))
        f.ms = np.array(f.ms, float)
    else:
        F, fps = video(src, A); f.lossy = True
        ims, f.ms = F, np.arange(len(F)) * 1000.0 / fps
    if len(ims) < 3: raise SystemExit('motion: fewer than 3 frames in ' + src)
    F = ims if isinstance(ims, np.ndarray) else np.stack(ims)
    if not f.lossy:
        k = A.px or grid(F)
        if k > 1: F = F[:, k // 2::k, k // 2::k]
    twin = os.path.join(src, 'twin'); f.twin = None
    if f.log and os.path.isdir(twin):
        g = load(twin, A, True); m = min(len(F), len(g.F))
        F, f.ms, f.log['rows'] = F[:m], f.ms[:m], f.log['rows'][:m]; f.twin = g
    f.F = F; f.lead = f.log['lead'] if f.log else 0
    if A.at is not None: f.lead = int(np.searchsorted(f.ms, A.at))
    f.acted = f.lead > 0
    f.ms = f.ms - f.ms[f.lead]
    f.rows = f.log['rows'] if f.log else None
    f.TH = 30 if f.lossy else 12
    cams = [r['cam'] for r in f.rows] if f.rows else pan(f)
    f.cam = np.array(cams)
    if bare: return f
    both = [f, f.twin] if f.twin else [f]; lo = np.min([g.cam.min(axis=0) for g in both], axis=0); f.base = lo
    for g in both: g.cam = g.cam - lo
    far = np.max([g.cam.max(axis=0) for g in both], axis=0)
    for g in both: settle(g, far)
    return f

def grid(F):
    # the whole number of picture px an art px takes: the biggest block that is all one colour
    a = F[len(F) // 2]
    for k in (8, 7, 6, 5, 4, 3, 2):
        h, w = a.shape[0] // k * k, a.shape[1] // k * k
        if h < 32 or w < 32: continue
        b = a[:h, :w]
        if (b == np.repeat(np.repeat(b[::k, ::k], k, 0), k, 1)).mean() > 0.999: return k
    return 1

def pan(f):
    # a film with no log may still pan: the shift between two frames by phase, kept only
    # when sliding by it leaves far less changed than standing still does
    out, at = [(0, 0)], np.array([0, 0])
    G = f.F[..., 1].astype(np.float32)
    H, W = G.shape[1:]
    for a, b in zip(G, G[1:]):
        still = (np.abs(a - b) > f.TH).mean()
        if still > 0.15:
            R = np.fft.rfft2(a) * np.conj(np.fft.rfft2(b)); R /= np.abs(R) + 1e-6
            c = np.fft.irfft2(R, s=(H, W)); y, x = np.unravel_index(int(c.argmax()), c.shape)
            y, x = (y - H if y > H // 2 else y), (x - W if x > W // 2 else x)
            if (x or y) and abs(x) < W // 2 and abs(y) < H // 2:
                pa = a[max(0, y):H + min(0, y), max(0, x):W + min(0, x)]; pb = b[max(0, -y):H + min(0, -y), max(0, -x):W + min(0, -x)]
                if (np.abs(pa - pb) > f.TH).mean() < still * 0.5: at = at + [x, y]
        out.append(tuple(at))
    return out

def settle(f, far):
    # every frame laid where the camera stood, so a pan is not motion: F over a canvas that
    # holds the whole ride, `ok` the part of it each frame saw
    n, h, w = f.F.shape[:3]; mx, my = map(int, far)
    f.view = (w, h); f.still = not (mx or my)
    if f.still: f.ok = None; return
    if n * (h + my) * (w + mx) * 3 > 2.5e9: raise SystemExit('motion: the camera goes too far for one read; film less of it')
    F = np.zeros((n, h + my, w + mx, 3), np.uint8); ok = np.zeros(F.shape[:3], bool)
    for i, (x, y) in enumerate(f.cam): F[i, y:y + h, x:x + w] = f.F[i]; ok[i, y:y + h, x:x + w] = True
    f.F, f.ok = F, ok

def differ(a, b, th): return (np.abs(a.astype(np.int16) - b.astype(np.int16)).max(axis=-1) > th)

def grow(m, r):
    out = m.copy()
    for _ in range(r):
        o = out.copy(); o[1:] |= out[:-1]; o[:-1] |= out[1:]; o[:, 1:] |= out[:, :-1]; o[:, :-1] |= out[:, 1:]; out = o
    return out

# ---- the measuring -----------------------------------------------------------------------

def measure(f):
    F, n, L = f.F, len(f.F), f.lead
    f.chg = np.zeros(F.shape[:3], bool)
    for t in range(1, n):
        f.chg[t] = differ(F[t], F[t - 1], f.TH)
        if f.ok is not None: f.chg[t] &= f.ok[t] & f.ok[t - 1]
    # ON SHOW: what differs from the twin's same frame, where nothing was done; with no twin,
    # from the picture just before the act, less what was already moving by itself
    G = f.twin; ref = max(0, L - 1); f.on = np.zeros(n, int); f.onm = np.zeros(F.shape[:3], bool)
    f.plain = (lambda t: G.F[t]) if G else (lambda t: F[ref])
    own = grow(f.chg[1:L].any(axis=0), 2) if L > 2 and not G else None
    for t in range(L, n) if f.acted else ():
        m = differ(F[t], f.plain(t), f.TH)
        if own is not None: m &= ~own
        if f.ok is not None: m &= f.ok[t] & (G.ok[t] if G else f.ok[ref])
        f.onm[t] = m; f.on[t] = m.sum()
    # the act's own share of a frame's change: on what is on show now, or was a frame ago
    f.ev = f.chg.copy()
    if f.acted: f.ev[:L] = False; f.ev[L:] &= f.onm[L:] | f.onm[L - 1:-1]
    f.act = f.ev.sum(axis=(1, 2))
    f.lum = np.stack([(im @ np.array([0.3, 0.6, 0.1], np.float32)).astype(np.uint8) for im in F])

def tracks(f):
    # {name: (frames, x, y)} in canvas px, for the bodies the log followed
    out = {}
    if not f.rows: return out
    base = f.base
    for i, r in enumerate(f.rows):
        for name, (x, y) in r['tr'].items(): out.setdefault(name, []).append((i, x - base[0], y - base[1]))
    return {k: np.array(v) for k, v in out.items() if len(v) > 2}

def runs(m):
    # [start, end) of every stretch of True
    d = np.flatnonzero(np.diff(np.concatenate([[0], np.asarray(m, int), [0]])))
    return list(zip(d[::2], d[1::2]))

def box_of(m, pad=0, least=1):
    # the box round what is True, the few strays at its edges let go
    ys, xs = np.nonzero(m)
    if len(xs) < least: return None
    lo, hi = (0.5, 99.5) if len(xs) > 400 else (0, 100)
    x0, x1 = np.percentile(xs, [lo, hi]).astype(int); y0, y1 = np.percentile(ys, [lo, hi]).astype(int)
    H, W = m.shape
    x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + 1 + pad), min(H, y1 + 1 + pad)
    return [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]

def judge(f):
    # the plain words: say() is a fact, look() is what usually reads as a fault
    n, L, ms = len(f.F), f.lead, f.ms
    f.said, f.keys, f.nums = [], {}, {}
    say = lambda t: f.said.append('     ' + t)
    look = lambda t: f.said.append('LOOK ' + t)
    at = lambda i: '%d ms' % round(ms[i])
    where = lambda m: (lambda b: 'at %d,%d (%dx%d px)' % tuple(b) if b else '')(box_of(m))
    area = f.F.shape[1] * f.F.shape[2]
    hits = [i for i, r in enumerate(f.rows or []) if r['hits'] and i >= L]
    cues = [(i, c) for i, r in enumerate(f.rows or []) if i >= L for c in r['cues']]
    f.hits, f.cues = hits, cues
    floor = 24 if f.lossy else 4
    live = f.act >= floor

    if f.acted:
        f.keys[max(0, L - 1)] = 'BEFORE'
        if not live.any():
            look('NOTHING HAPPENED: no pixel changed after the act that was not already moving')
        else:
            first, last = int(np.argmax(live)), int(n - 1 - np.argmax(live[::-1]))
            f.first, f.last = first, last
            delay = ms[first]; f.nums['first change ms'] = round(delay)
            f.keys[first] = 'FIRST'
            (look if delay > 100 else say)('first change on screen %d ms after the act%s' % (delay, ': over 100 ms feels late' if delay > 100 else ''))
            peak = int(f.on.argmax()); f.keys[peak] = 'MOST'
            f.nums['most on show px'] = int(f.on[peak]); f.nums['most at ms'] = round(ms[peak])
            half = runs(f.on >= f.on[peak] * 0.5); a, b = max(half, key=lambda r: r[1] - r[0]); b = min(b, n - 1)
            f.nums['half of it on show for ms'] = round(ms[b] - ms[a])
            say('most on show at %s: %d px %s; at least half of that is there for %d ms' % (at(peak), f.on[peak], where(f.onm[peak]), ms[b] - ms[a]))
            if ms[b] - ms[a] < 100 and f.on[peak] > 40: look('that is under 100 ms at its biggest: a blink, few will read it')
            m = f.onm[peak]
            con = float(np.abs(f.lum[peak][m].astype(int) - f.plain(peak)[m] @ np.array([0.3, 0.6, 0.1])).mean()) if m.any() else 0
            f.nums['contrast'] = round(con)
            (look if con < 25 else say)('it stands %d of 255 off the ground behind it%s' % (con, ': it melts in' if con < 25 else ''))
            if last >= n - 2: say('still changing when the film ends: film longer to see it settle')
            else: f.keys[last] = 'LAST'; f.nums['settled ms'] = round(ms[last]); say('last change at %s; %d px stay different from before' % (at(last), f.on[-1]))
            # whole things there or gone between one frame and the next
            top, gone = max(f.on[peak], 1), []
            for t in range(max(1, L), n):
                step = int(f.on[t]) - int(f.on[t - 1])
                if abs(step) < max(60, 0.45 * top): continue
                f.keys[t if step > 0 else t - 1] = 'POP IN' if step > 0 else 'POP OUT'
                if step > 0: say('comes in whole at %s: %d px in one frame, no build-up' % (at(t), step))
                else: gone.append((t, -step))
            if gone: look('cut off %s: %d px gone in one frame, no fade or fall' % ('at ' + at(gone[0][0]) if len(gone) == 1 else '%d times from %s' % (len(gone), at(gone[0][0])), max(g for _, g in gone)))
            for a, b in runs(f.act[first:last + 1] < floor):
                if ms[b + first - 1] - ms[a + first] >= 120: say('holds still from %s for %d ms' % (at(a + first), ms[b + first - 1] - ms[a + first]))
            if len(hits) > FIGHT:
                f.keys[hits[0]] = 'HIT'
                say('%d blows land from %s to %s' % (sum(len(f.rows[i]['hits']) for i in hits), at(hits[0]), at(hits[-1])))
            for i in hits if len(hits) <= FIGHT else ():
                f.keys[i] = 'HIT'
                same = f.act[i:min(n, i + 3)].max() if i < n else 0; before = np.median(f.act[max(L, i - 6):i]) if i > L else 0
                loud = same >= max(30, 1.5 * before)
                (say if loud else look)('hit for %s at %s: %s' % ('+'.join(map(str, f.rows[i]['hits'])), at(i), 'the picture jumps with it (%d px)' % same if loud else 'the picture barely answers it (%d px changed, %d a frame before)' % (same, before)))
            if cues:
                seen = {}
                for i, c in cues: seen.setdefault(c, []).append(int(round(ms[i])))
                say('sounds: ' + ', '.join('%s %s' % (c, '/'.join(map(str, v[:4]))) for c, v in list(seen.items())[:8]) + ' ms')
                for i in hits if len(hits) <= FIGHT else ():
                    if not any(abs(ms[c] - ms[i]) <= 50 for c, _ in cues): look('the hit at %s has no sound within 50 ms' % at(i))
    # the drawing rate: how often a new picture comes while something is moving
    moving = np.flatnonzero(live)
    if len(moving) > 4:
        gap = float(np.median(np.diff(ms[moving]))); f.nums['new picture every ms'] = round(gap)
        if gap > 25: say('a new picture about every %d ms (%d a second)' % (gap, 1000 / gap))

    # one-frame faults anywhere in the picture
    flick = flicker(f)
    if flick is not None:
        look('flicker: %d px go back and forth %s' % (flick.sum(), where(flick))); f.flick = flick
    f.nums['flicker px'] = int(flick.sum()) if flick is not None else 0
    jumps = np.zeros(n)
    for t in range(1, n):
        both = np.ones(f.lum.shape[1:], bool) if f.ok is None else f.ok[t] & f.ok[t - 1]
        jumps[t] = (np.abs(f.lum[t].astype(int) - f.lum[t - 1].astype(int)) > 40)[both].mean() if both.any() else 1
    big = np.flatnonzero(jumps > 0.25)
    f.nums['whole-frame jumps'] = len(big)
    if len(big):
        look('%d frame%s where over a quarter of the picture jumps in light (a flash or a cut): %s' % (len(big), 's' if len(big) > 1 else '', ', '.join(at(i) for i in big[:6])))
        f.keys[int(big[0])] = 'JUMP'
        if any((ms[big] >= ms[i]).sum() - (ms[big] > ms[i] + 1000).sum() > 3 for i in big): look('more than 3 of them in a second: a risk for people with photosensitive epilepsy')

    bodies(f, say, look, at)
    alive(f, say, look, area)

def blocks(m):
    # how many px of each 8 px block are True
    H, W = m.shape[0] // 8 * 8, m.shape[1] // 8 * 8
    return m[:H, :W].reshape(H // 8, 8, W // 8, 8).sum(axis=(1, 3))

def flicker(f):
    # an 8 px patch that goes back to a picture it left within 100 ms, three times over. A body
    # walking through a patch never brings an old picture back, so honest motion is not caught
    n = len(f.F); back = None; lags = [k for k in range(2, 13) if f.ms[k] - f.ms[0] <= 101] if n > 13 else [2]
    if not lags: return None
    left = [blocks(f.chg[t]) for t in range(n)]; back = np.zeros(left[0].shape, int)
    for t in range(2, n):
        hot = left[t] >= 12
        if not hot.any(): continue
        ret = np.zeros_like(hot)
        for k in lags:
            if t - k >= 0: ret |= hot & (blocks(differ(f.F[t], f.F[t - k], f.TH)) <= 1)
        back += ret
    bad = back >= 3
    if not bad.any(): return None
    m = np.zeros(f.F.shape[1:3], bool); up = np.repeat(np.repeat(bad, 8, 0), 8, 1); m[:up.shape[0], :up.shape[1]] = up
    return m & (f.chg.sum(axis=0) >= 3)

def bodies(f, say, look, at):
    # the followed bodies: how far, how fast, and any frame that does not fit the ones round it.
    # A fault many bodies share is one line, with the worst of them named
    f.tr = tracks(f); f.movers = []; bad = {}; lines = {}
    for name, T in f.tr.items():
        i, x, y = T[:, 0].astype(int), T[:, 1], T[:, 2]
        d = np.hypot(np.diff(x), np.diff(y)); d[np.diff(i) != 1] = 0
        late = i[1:] >= f.lead
        if d[late].sum() < 6: continue
        go = d[(d > 0.05) & late]
        f.movers.append((float(d[late].sum()), name, i[1:], d))
        near = lambda k: float(np.median(np.concatenate([d[max(0, k - 4):k], d[k + 1:k + 5], [0]])))
        worst = int(np.argmax(d - np.array([4 * near(k) for k in range(len(d))])))
        if d[worst] > 8 and d[worst] > 4 * max(near(worst), 0.5):
            bad.setdefault('jump', []).append((d[worst], '%s, %d px in one frame at %s' % (name, d[worst], at(i[worst + 1])))); f.keys[int(i[worst + 1])] = 'JUMP'
        if name.startswith('shot'): continue
        # on whole px, as it is drawn: a step back and forth again is a shiver
        sx, sy = np.diff(np.round(x)), np.diff(np.round(y))
        shiver = int(((sx[1:] * sx[:-1] < 0) | (sy[1:] * sy[:-1] < 0)).sum())
        if shiver >= 3: bad.setdefault('shiver', []).append((shiver, '%s, back on itself %d times' % (name, shiver)))
        stall = sum(1 for a, b in runs(d < 0.05) if 0 < a and b < len(d) and b - a <= 3 and d[a - 1] > 1 and d[b] > 1)
        if stall: bad.setdefault('stall mid-move', []).append((stall, '%s, %d time%s' % (name, stall, 's' if stall > 1 else '')))
        top = np.percentile(go, 95); up = int(np.argmax(d[late] >= top * 0.9) - np.argmax(d[late] > 0.05))
        lines[name] = '%s goes %d px, top speed %.1f px a frame, full speed %d ms after its first step' % (name, d[late].sum(), d[late].max(), max(0, up) * (f.ms[1] - f.ms[0]))
    f.movers.sort(reverse=True)
    for kind, who in bad.items(): look('%d of %d moving bodies %s; the worst: %s' % (len(who), len(f.movers), kind, max(who)[1])); f.nums['bodies that ' + kind] = len(who)
    for _, name, _, _ in f.movers[:3]:
        if name in lines: say(lines[name])
    # a crowd: how many stand so close on another that a player cannot tell them apart
    share, most = [], 0
    for t in range(f.lead, len(f.F)):
        P = np.array([[*T[k, 1:3]] for name, T in f.tr.items() if not name.startswith('shot') for k in np.flatnonzero(T[:, 0] == t)])
        if len(P) < 8: continue
        D = np.hypot(*(P[:, None] - P[None]).transpose(2, 0, 1)); np.fill_diagonal(D, 1e9); share.append((D.min(axis=0) < CLOSE).mean()); most = max(most, len(P))
    if share:
        s = 100 * float(np.median(share)); f.nums['bodies in view'] = most; f.nums['stacked bodies %'] = round(s)
        (look if s > 30 else say)('a crowd of up to %d: on a usual frame %d%% of them stand within %d px of another%s' % (most, s, CLOSE, ', one blob to the eye' if s > 30 else ''))

def alive(f, say, look, area):
    # how much of the picture ever moves, and the longest it all stood still
    ever = f.chg.any(axis=0); f.ever = ever.mean()
    f.nums['moves at all %'] = round(100 * float(f.ever), 1)
    if f.acted: return
    say('%.1f%% of the picture moves at some time in %.1f s; on a usual frame %.2f%% of it changes' % (100 * f.ever, (f.ms[-1] - f.ms[0]) / 1000, 100 * np.median(f.chg[1:].mean(axis=(1, 2)))))
    H, W = ever.shape; g = ever[:H // 20 * 20, :W // 20 * 20].reshape(H // 20, 20, W // 20, 20).mean(axis=(1, 3)) > 0.02
    f.nums['blocks with life %'] = round(100 * float(g.mean()))
    (look if g.mean() < 0.15 else say)('%d%% of its 20 px blocks have anything moving in them%s' % (100 * g.mean(), ': mostly a still picture' if g.mean() < 0.15 else ''))
    dead = max((b - a for a, b in runs(f.chg.sum(axis=(1, 2))[1:] < 4)), default=0); gap = f.ms[1] - f.ms[0]
    if dead * gap >= 500: look('nothing at all moves for %d ms' % (dead * gap))

# ---- the pictures ----------------------------------------------------------------------------

def word(img, t, x, y, col=PAPER, s=2):
    g = glyphs([[(t, col)]], s); img.paste(g, (int(x), int(y)), g); return g.width

def frame_box(f):
    if not f.acted: return [0, 0, f.F.shape[2], f.F.shape[1]]
    b = box_of(f.ev.any(axis=0), 10, 4) or [0, 0, f.F.shape[2], f.F.shape[1]]
    H, W = f.F.shape[1:3]
    for k, least, most in ((0, 72, W), (1, 48, H)):  # never so tight that nothing known stands beside it
        if b[k + 2] < least: b[k] = max(0, min(most - least, b[k] - (least - b[k + 2]) // 2)); b[k + 2] = min(least, most)
    return b

def pick(f, n=8):
    # the named frames first, then the gap with the most change in it is halved until n
    order = ['BEFORE', 'HIT', 'FIRST', 'MOST', 'POP OUT', 'JUMP', 'POP IN', 'LAST']
    got = {}
    for i in sorted(f.keys, key=lambda i: (order.index(f.keys[i]), i)):
        if len(got) < n - 1 and all(abs(i - j) > 1 for j in got): got[i] = f.keys[i]
    if not f.acted: got[0] = ''
    end = min(len(f.F) - 1, getattr(f, 'last', len(f.F) - 1) + 1); w = (f.ev if f.acted else f.chg).sum(axis=(1, 2)).astype(float) + 0.01
    while len(got) < n:
        k = sorted(got) + ([end + 1] if max(got) < end else []); best = None
        for a, b in zip(k, k[1:]):
            s = w[a + 1:b]
            if b - a > 2 and (best is None or s.sum() > best[0]): best = (s.sum(), a + 1 + int(np.searchsorted(np.cumsum(s), s.sum() / 2)))
        i = min(best[1], end, len(f.F) - 1) if best else None
        if i is None or i in got: break
        got[i] = ''
    return sorted(got.items())

def layout(n, w, h, head, lab, cap=8):
    # columns and the biggest whole scale that fit n panels in what an eye takes whole
    best = None
    for c in range(1, n + 1):
        r = math.ceil(n / c); s = min((EYE_W - 4 * (c + 1)) // (c * w), (EYE_H - head - r * (lab + 4) - 4) // (r * h), cap)
        if best is None or s > best[0]: best = (s, c, r)
    s, c, r = best
    return max(1, s), c, r

def sheet(f, keys, b, title, path, films=None):
    films = films or [('', f)]
    x, y, w, h = b; head, lab = 20, 14; cells = [(tag, g, i, k) for tag, g in films for i, k in keys]
    s, c, r = layout(len(cells), w, h, head, lab) if len(films) == 1 else (max(1, min((EYE_W - 4) // len(keys) // w, (EYE_H - head - 40) // (2 * h))), len(keys), 2)
    img = Image.new('RGB', (max(c * (w * s + 4) + 4, 640), head + r * (h * s + lab + 4) + 4), rgb(INK))
    word(img, title, 4, 5, GOLD)
    for j, (tag, g, i, k) in enumerate(cells):
        X, Y = 4 + (j % c) * (w * s + 4), head + (j // c) * (h * s + lab + 4)
        t = min(len(g.F) - 1, max(0, i)); im = Image.fromarray(g.F[t][y:y + h, x:x + w])
        word(img, '%s%d MS %s' % (tag, round(g.ms[t]), k), X, Y + 2, PAPER if not k else GOLD)
        img.paste(im.resize((im.width * s, im.height * s), Image.NEAREST), (X, Y + lab))
    img.save(path)

def ramp(u):
    c = np.array([rgb(q) for q in RAMP], float); p = np.clip(np.asarray(u, float), 0, 1) * (len(c) - 1); i = np.minimum(p.astype(int), len(c) - 2)
    return (c[i] + (c[i + 1] - c[i]) * (p - i)[..., None]).astype(np.uint8)

def trail(f, b, title, path):
    # each px that differed from before takes the colour of the moment it differed the most
    x, y, w, h = b; a, z = f.lead, getattr(f, 'last', len(f.F) - 1)
    best = np.zeros(f.F.shape[1:3], np.int16); when = np.zeros(best.shape, np.int32)
    for t in range(a, z + 1):
        d = np.where(f.onm[t], np.abs(f.F[t].astype(np.int16) - f.plain(t)).max(axis=-1), 0); m = d > best
        best[m] = d[m]; when[m] = t
    grey = (f.lum[max(0, a - 1)][..., None] * 0.35 + 18).astype(np.uint8).repeat(3, axis=-1)
    span = max(1, z - a); out = np.where((best > 0)[..., None], ramp((when - a) / span), grey)
    crowd = len(f.movers) > 8  # then the paths are the picture, and the px they cross are left out
    if crowd: out = grey
    s = max(1, min(EYE_W // w, (EYE_H - 44) // h, 8))
    img = Image.new('RGB', (max(w * s, 640), h * s + 44), rgb(INK)); img.paste(Image.fromarray(out[y:y + h, x:x + w]).resize((w * s, h * s), Image.NEAREST), (0, 20))
    px = img.load()
    for _, name, _, _ in f.movers[:60]: # a followed body: a dot every 3 frames, so far apart is fast
        T = f.tr[name]
        for i, X, Y in T[T[:, 0] >= a][::3]:
            if i > z: break
            X, Y = int((X - x) * s), int((Y - y) * s) + 20; col = tuple(int(v) for v in ramp((i - a) / span))
            for dx in range(-3, 4):
                for dy in range(-3, 4):
                    if 0 <= X + dx < w * s and 20 <= Y + dy < h * s + 20: px[X + dx, Y + dy] = col if crowd or max(abs(dx), abs(dy)) < 3 else rgb('#ffffff')
    word(img, title, 4, 5, GOLD)
    bar = np.repeat(ramp(np.linspace(0, 1, 300))[None], 10, axis=0); img.paste(Image.fromarray(bar), (70, h * s + 28))
    word(img, '%d MS' % round(f.ms[a]), 4, h * s + 28); word(img, '%d MS   DOTS: A BODY EVERY 3 FRAMES' % round(f.ms[z]), 378, h * s + 28)
    img.save(path)

def life(f, title, path):
    # a place left alone: the moving px lit by how often they change, the rest left dark
    n = f.chg[1:].mean(axis=0); H, W = n.shape; s = max(1, min(EYE_W // W, (EYE_H - 20) // H, 4))
    out = np.where((n > 0)[..., None], ramp(np.sqrt(np.minimum(1, n * 3))), (f.lum[0][..., None] * 0.35 + 18).astype(np.uint8).repeat(3, axis=-1))
    img = Image.new('RGB', (max(W * s, 640), H * s + 20), rgb(INK)); img.paste(Image.fromarray(out).resize((W * s, H * s), Image.NEAREST), (0, 20))
    word(img, title + '   BLUE: MOVES NOW AND THEN   RED: ALL THE TIME', 4, 5, GOLD); img.save(path)

def beat(films, title, path):
    # one timeline a film: on show, change a frame, speeds, hits and sounds, over milliseconds
    rowh, W, X0 = (300 if len(films) == 1 else 330), EYE_W, 110; img = Image.new('RGB', (W, 24 + rowh * len(films)), rgb(INK)); a = np.asarray(img).copy()
    t0 = min(g.ms[0] for _, g in films); t1 = max(g.ms[-1] for _, g in films); xs = lambda m: X0 + (m - t0) / (t1 - t0) * (W - X0 - 12)
    texts = [(title, 4, 6, GOLD)]
    top_on = max(max(int(g.on.max()) for _, g in films), 1); top_ch = max(max(int(g.act.max()) for _, g in films), 1); top_sp = max([float(d.max()) for _, g in films for _, _, _, d in g.movers[:3]] or [1])
    step = next(s for s in (50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 60000) if (t1 - t0) / s <= 16)
    for k, (tag, g) in enumerate(films):
        Y = 24 + k * rowh
        def plot(vals, idx, y0, h, top, col, fill=True):
            for j, i in enumerate(idx):
                u = int(round(xs(g.ms[i]))); v = int(round(xs(g.ms[min(i + 1, len(g.ms) - 1)]))); hh = int(round(vals[j] / top * h))
                if hh: a[(y0 + h - hh):(y0 + h if fill else y0 + h - hh + 2), u:max(u + 1, v - (1 if v - u > 3 else 0))] = rgb(col)
        for m in range(int(math.ceil(t0 / step)) * step, int(t1) + 1, step):
            u = int(xs(m)); a[Y + 14:Y + rowh - 30, u] = rgb('#26304a' if m else '#ffffff'); texts.append((str(m), u - 6, Y + rowh - 26, DIM if m else PAPER))
        idx = range(len(g.F))
        plot(g.on if g.acted else g.act * 0, idx, Y + 16, 100, top_on, '#6aa8e8'); plot(g.act, idx, Y + 124, 60, top_ch, '#f2cc6a')
        texts += [(tag + 'ON SHOW', 4, Y + 60, '#6aa8e8'), ('CHANGE', 4, Y + 150, '#f2cc6a')]
        for q, (_, name, i, d) in enumerate(g.movers[:3]):
            col = ['#4fe07a', '#ff8a2e', '#c58bff'][q]; plot(d, i, Y + 190, 40, top_sp, col, False); texts.append((name.upper()[:12], 4, Y + 192 + q * 13, col))
        for i in g.hits: a[Y + 14:Y + 250, int(xs(g.ms[i]))] = rgb('#ff3b5c'); texts.append(('HIT', xs(g.ms[i]) + 3, Y + 16, '#ff3b5c'))
        end = [-99, -99]
        for i, c in g.cues[:40]:
            u = xs(g.ms[i]); r = 0 if u > end[0] else 1
            a[Y + 236 + r * 12:Y + 246 + r * 12, int(u)] = rgb(PAPER)
            if u > end[r]: texts.append((c.upper().replace('_', ''), u + 3, Y + 236 + r * 12, PAPER)); end[r] = u + 3 + len(c) * 8 + 6
        if g.cues: texts.append(('SOUND', 4, Y + 238, PAPER))
    img = Image.fromarray(a)
    for t, x, y, c in texts: word(img, t, x, y, c)
    img.save(path)

def gif(f, b, path):
    x, y, w, h = b; s = max(1, min(960 // w, 540 // h, 6)); ms = f.ms; ims, dur = [], []
    pick, due = [], -1e9
    for i in range(len(f.F)):  # a GIF cannot hold 60 a second: every frame a 30th apart, its own time kept
        if ms[i] - due >= 32: pick.append(i); due = ms[i]
    for a, i in enumerate(pick):
        im = Image.fromarray(f.F[i][y:y + h, x:x + w]); ims.append(im.resize((w * s, h * s), Image.NEAREST))
        nxt = ms[pick[a + 1]] if a + 1 < len(pick) else ms[i] + 600; dur.append(int(round((nxt - ms[0]) / 10) - round((ms[i] - ms[0]) / 10)) * 10)
    ims[0].save(path, save_all=True, append_images=ims[1:], duration=dur, loop=0)

# ---- the run --------------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('film'); ap.add_argument('--out', required=True); ap.add_argument('--vs'); ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--px', type=int); ap.add_argument('--at', type=float); ap.add_argument('--name')
    ap.add_argument('--from', dest='t0', type=float, default=0); ap.add_argument('--to', dest='t1', type=float)
    A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
    films = [load(p, A) for p in ([A.vs] if A.vs else []) + [A.film]]
    for f in films: measure(f); judge(f)
    f = films[-1]; log = f.log or {}; name = (A.name or log.get('name') or os.path.splitext(os.path.basename(A.film.rstrip('/')))[0]).upper()
    title = ('STAGED  ' if log.get('staged') else '') + name + ('  ' + log['act'].upper() if log.get('act') else '')
    p = lambda n: os.path.join(A.out, n)
    for old in ('moments', 'trail', 'beat', 'alive', 'vs'):  # a last look's pictures never pass for this one's
        if os.path.exists(p(old + '.png')): os.remove(p(old + '.png'))
    b = frame_box(f); keys = pick(f); made = ['moments.png', 'beat.png']
    if layout(len(keys), b[2], b[3], 20, 14)[0] < 2: keys = pick(f, 6)  # a wide scene: fewer frames, each twice as big
    sheet(f, keys, b, title, p('moments.png'))
    if f.acted: trail(f, b, title, p('trail.png')); made.insert(1, 'trail.png')
    else: life(f, title, p('alive.png')); made.insert(1, 'alive.png')
    tags = [''] if len(films) == 1 else ['TODAY ', 'NEW ']
    beat(list(zip(tags, films)), title, p('beat.png')); gif(f, b, p('moment.gif'))
    out = [title + '   %d frames, %d ms%s' % (len(f.F), f.ms[-1] - f.ms[0], '' if f.still else ', the camera moving (taken out before measuring)')] + f.said
    if len(films) > 1:
        g = films[0]
        if g.F.shape == f.F.shape:
            few = keys if len(keys) <= 5 else [keys[i] for i in sorted({0, *np.linspace(1, len(keys) - 1, 4).astype(int)})]
            bb = [frame_box(q) for q in films]; x0, y0 = min(q[0] for q in bb), min(q[1] for q in bb)
            sheet(f, few, [x0, y0, max(q[0] + q[2] for q in bb) - x0, max(q[1] + q[3] for q in bb) - y0], title, p('vs.png'), list(zip(tags, films))); made.append('vs.png')
        out.append('TODAY -> NEW')
        for k in sorted(set(g.nums) | set(f.nums)): out.append('     %-28s %s -> %s%s' % (k, g.nums.get(k, '-'), f.nums.get(k, '-'), '' if g.nums.get(k) != f.nums.get(k) else '   same'))
    shots = [(i, k) for i, k in keys if k in ('FIRST', 'HIT', 'MOST')][:3] or [keys[0]]
    json.dump({'title': title, 'box': b, 'numbers': f.nums, 'said': f.said, 'keys': [[int(i), round(float(f.ms[i])), k] for i, k in keys],
        'screens': [{'i': int(i), 'name': (k or 'first').lower() + '-%d' % round(f.ms[i])} for i, k in shots],
        'on': f.on.tolist(), 'change': f.act.tolist(), 'ms': [round(float(m), 1) for m in f.ms]}, open(p('motion.json'), 'w'))
    print('\n'.join(out)); print('look at ' + ' '.join(made) + '  in ' + os.path.abspath(A.out) + '  (moment.gif is for people)')

if __name__ == '__main__': main()
