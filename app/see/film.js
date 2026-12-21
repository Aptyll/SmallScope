// The film half of see.js (--film): a moment played tick by tick on the staged spot, every
// frame of the world layer kept with what the sim knew on it (bodies, hits, sound cues),
// then read by motion.py into a few pictures and a page of plain measurements. The real
// screen, HUD and all, is written for the few moments the reader names.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const LEAD = 12;   // ticks filmed before the act, so the first picture is the calm before it
const BATCH = 15;  // ticks a call, so no answer is too big for the wire
const KEEP = 300;  // ticks whose screens fit in the page's memory; a longer film has none

const png = (file, url) => { fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); return file; };

function read(argv) {
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const r = spawnSync(py, [path.join(__dirname, 'motion.py'), ...argv], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error) throw new Error('the reader needs ' + py + ' with Pillow and numpy: ' + r.error.message);
  if (r.status !== 0) throw new Error('motion.py: ' + (r.stderr.trim().split('\n').pop() || 'failed'));
  return r.stdout.trim();
}

// one stage filmed into the folder `raw`
async function roll(st, A, raw, total, lead, twin) {
  const pg = st.pg, hour = String(A.time || 'day').split(',')[0], rows = [];
  fs.mkdirSync(raw, { recursive: true });
  await pg.eval((h) => SEE.time(h), hour);
  if (A.act) await pg.eval((t, ids) => SEE.acts(t, ids), A.act, st.heroes.map((h) => h.id));
  const info = await pg.eval((o) => { SEE.twin = o.twin; return SEE.filmStart(o); }, { twin, k: (A.wide ? 1 : 2) * st.boot.devScale, follow: !!A.follow, lead, keep: !twin && total <= KEEP });
  while (rows.length < total) {
    const got = await pg.eval((n) => SEE.filmRun(n), Math.min(BATCH, total - rows.length));
    got.world.forEach((url, i) => png(path.join(raw, 'f' + String(rows.length + i).padStart(4, '0') + '.png'), url));
    rows.push(...got.rows);
  }
  fs.writeFileSync(path.join(raw, 'log.json'), JSON.stringify({ fps: 60, lead, act: A.act || (A.do ? path.basename(A.do) : ''), staged: st.art.length > 0,
    name: st.spot.name, hour, view: info.view, rows }));
  return raw;
}

// The wind, the clouds and the water move too, so an act is filmed beside its twin: the same
// stage on the same clock with nothing done on it. What differs between them is the act's.
async function shootFilm(A, sides, dir, twinOf) {
  const secs = A.film === true ? 1.5 : +A.film;
  if (!(secs > 0 && secs <= 20)) throw new Error('--film takes seconds, up to 20');
  const acted = !!(A.act || A.do), lead = acted ? LEAD : 0, total = lead + Math.round(secs * 60), films = [];
  for (const side of sides) {
    const d = side.name === 'today' && sides.length > 1 ? path.join(dir, 'today') : dir, raw = path.join(d, 'frames'), both = [];
    fs.rmSync(raw, { recursive: true, force: true });
    both.push(roll(side.st, A, raw, total, lead, false));
    let st = null;
    if (acted) both.push(twinOf(side).then((s) => { st = s; return roll(s, A, path.join(raw, 'twin'), total, lead, true); }));
    const done = await Promise.allSettled(both); // the twin's browser is shut whichever of them failed
    if (st) await st.close().catch(() => {});
    for (const r of done) if (r.status === 'rejected') throw r.reason;
    films.push(raw);
  }
  const now = films[films.length - 1], pg = sides[sides.length - 1].st.pg;
  let said = read([now, '--out', dir, ...(films.length > 1 ? ['--vs', films[0]] : [])]);
  if (total <= KEEP) {
    const shots = JSON.parse(fs.readFileSync(path.join(dir, 'motion.json'), 'utf8')).screens;
    for (const s of shots) png(path.join(dir, 'screen-' + s.name + '.png'), await pg.eval((i) => SEE.filmScreen(i), s.i));
    said += '\nscreens  ' + shots.map((s) => 'screen-' + s.name + '.png').join(' ') + '  (what a player has on those frames, HUD on)';
  }
  return { films, said };
}
module.exports = { shootFilm };
