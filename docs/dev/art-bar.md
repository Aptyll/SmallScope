# A note on what looks good

**A note, not a rule, and parked** (Noah, 2026-11-18: "Delay this, maybe write a note or
something, but don't make this a rule"). Nothing here is a step anyone must run: the
[art skill](../../.claude/skills/art/SKILL.md) is the way art is made and judged. This page keeps
what was learned about Noah's eye so it is not learned twice: the pieces he kept and rejected
(`docs/media/bar/`), his words for what was wrong, and an idea for judging new art against them
(`app/art/review.py`) that he has not asked for.

Three things were found:

- **Noah's eye is the ruler.** Colour count, lone pixels, outline cover, value range and the size
  of flat fields were all measured on what he kept and what he rejected, and none of them tells the
  two apart ([art.md](art.md), What was tried). So the bar is not a number. It is his own verdicts,
  kept as pictures, and new work is judged by standing among them.
- **The author cannot judge their own work.** You know what it is meant to be. The judge is one
  fresh reader ([the judge step](#the-judge-step)).
- **A fresh reader's own taste is not his.** Asked which pieces it would ship, a reader with only
  a rubric put his rejected pieces above his kept ones more often than not.
- **Showing it his verdicts does not fix that for a new subject.** November's 23 of 26 came from
  readers who were shown pieces of the same job as the ones they judged. With whole subjects held
  back, readers called 21 of 35 as he did, the same as without his verdicts and the same as always
  saying no ([what was measured](#what-was-measured)). So **no reader's yes stands in for his**:
  show him early, and cheaply.

## The five gates

A way to look at a sprite, in this order. A fault at one gate is fixed at that gate, not by polish.

1. **IDEA.** One idea, said in five words, and the flat shape alone shows it: *a lamp box on
   stilts*, *a stag with a crown of antlers*. It has a persona: you can say what it looks at and
   what it wants. "A brown animal" and "a tank" are not ideas.
2. **READ.** At the size a player sees, on snow and on the road, a stranger names it in a second
   and says which way it faces. Nothing melts into the snow, and it is not mistaken for something
   else (a plush, a pig, Santa).
3. **LIFE.** It is caught in the middle of something. A beast has a line of action from head to
   tail, weight on its feet, a head carried at its own height, shoulders and rump at different
   heights. A machine has a stance, a lean and something it looks at. A level back on four legs in
   a comb is a table.
4. **CRAFT.** Form is shaded in small clusters that follow the mass, under one light from the top
   left. One ramp, warm to cool, taken from the game's own palettes; an outline in the sprite's own
   dark. No flat panels split by seam lines, no decal, no blur or fringe, no lone pixels, no
   dither. The most pixels go to the face.
5. **FIT.** In a real game frame beside today's hero, rabbit and bear, nobody can pick it out as
   made by another hand: the same outline weight, pixel size, palette family, camera (top-down
   3/4) and scale. It sits under the heroes in a squint, never over them. Every part has a reason:
   it could stand, be held, work.

## A place

A camp, a pit, a base, a lane mouth: anything a player walks into. League's rule for its map is the
order the eye should find things: effects first, then bodies, and the ground last, as "a canvas for
other elements"; and more detail in the ground always costs clarity (Riot's 2014 Summoner's Rift
dev blogs). Softfall's kept and rejected places say the same thing.

1. **The owner is the landmark.** In a squint the eye lands on the creature or the building the
   place belongs to: it is the biggest, darkest or most saturated thing in view. No prop out-shouts
   it. A camp needs no built thing at all.
2. **A room with a mouth.** The forest wall wraps it and leaves one way in, or two. A thing set
   down on open snow is not a place. The mouth is plain to see, never behind brush (Riot widened
   its alcove mouths for this).
3. **Its own floor.** The ground changes underfoot (stone, ice, packed earth, trampled snow), and
   the edge of that floor is the edge of the fight. It should show on the minimap as a shape.
4. **The way in is drawn.** A path, a creek or a line of worn snow points at the mouth. Bushes sit
   where an ambush or a steal would wait, each for a reason someone can say.
5. **A quiet canvas.** Middle values, low saturation, wide rest. Detail gathers at edges and
   landmarks. Nothing natural stands on a ruler: no straight tree lines, no rectangular groves, no
   even spacing. Symmetry between the two sides is for fairness and is exact.
6. **It makes sense.** Nothing nobody built. Everything in the game's camera: tops and south walls.
7. **The epic one is one of a kind.** The boss room has a ground or a colour temperature found
   nowhere else on the map (League's pits are the only purple and the only scorched ground on the
   Rift). The room is sized to its owner, about three bodies of the boss across, and the boss faces
   the mouth.

## Noah's words

The faults he has named, each with the piece that earned it. A reader who uses one of these words
has found a certain fault.

| his words | what it looks like | the piece |
| --- | --- | --- |
| "not up to my standard" | a table body in flat panels, legs in a comb | boar, ibex |
| "opposite of toy": sharp, lean, capable | round, symmetric, stubby, cute by accident | BRUMA, the siege tank |
| "uncanny valley" | realistic feathers and anatomy in a stylized game | the golden eagle |
| "horrible" | outline and shading put on by a program: stiff mannequins | the first scouts |
| "really bad" | the silhouette and face of a thing he liked were changed | bear look round 1 |
| "don't make sense" | walls nobody built, a staff held level, a bow through a cloak | the bear lairs |
| "think about how League shows its camps" | a prop in a field instead of a pocket in the wall | lair round 4 |
| "an easy shortcut", "copy-pasted" | the same shape again in a new colour | ability circles, colour rims |
| "looks like it disappears" | pale on snow, see-through, too small to follow | the ranged shot, the hit flash |
| "not polished" | a seam where two systems meet | the black rim near pines |
| "losing quality" | key art flattened until the painter's detail is gone | the logo |
| "I like minimal" | decoration on UI chrome | the snowy HUD frame |
| "intentional, with persona" | (what he asks for) every light and part says something | the headlamps |

Two more that are his standing calls: one change a round, shown beside today's sprite; and when a
piece is rejected, draw a new subject, do not polish the old one.

## The judge step

Not part of the art skill, and **not a judge of a subject he has not seen**. It has a use from a
subject's second round on: with his answer to round one in the library (`add --set JOB`), a reader
can say whether round two repeats what he turned down. How it runs:

```
python3 app/art/review.py sprite W/rv new.png --is "wild boar" --kind beast --beside W/refs/tree.0.png --frame W/frame-snow.png --new 5
python3 app/art/review.py frame  W/rv new-frame.png --is "the orca" --kind place
```

That writes `W/rv/` for the reader and `W/rv.key.json` for you. The sheet has three bands: pieces
of the same kind Noah kept (K), pieces he rejected (R), with his words in `owner.md`, and the
numbered pieces to judge. The numbered band is the new art shuffled with one or two pieces he has
already judged, so the reader cannot tell which is new and every review tests its own reader.
`--beside` adds today's sprites it will stand next to (the pine, the pump; `app/art/cut.js` saves
them). `--frame` is the real game frame from `app/art/stage.js`; `--new` counts the new bodies in
it from the left.

1. **Walk the gates yourself** on `sheet.png` at full size, one line a gate. A gate you cannot
   answer in a line has failed.
2. **One fresh reader.** A subagent with no context is given only the folder `W/rv/` and
   `app/art/reviewer.md`, and answers in JSON. One reader, one call: it names each piece, says
   whether Noah would keep it and which K or R piece it is most like.
3. **The verdict is mechanical.** Save the answer and run
   `python3 app/art/review.py verdict W/rv answers.json`. A piece passes when the reader names it
   as meant, calls it kept, ranks it above every hidden rejected piece, calls it finished and not
   a placeholder, does not rank it under every neighbour, and does not pick it as the odd one out
   in the game frame. The command first checks the reader against the hidden pieces:
   one that calls fewer than three in four as Noah did is not a judge of his taste, so get another.
4. **A fail is the next brief.** The reader's `why` and `worst` say which gate. Redraw from that
   gate. Three failed rounds mean the idea is wrong: change the idea, or ask Noah for a reference
   picture.
5. A pass is not his yes: it only says the piece stands with what he kept.
6. **His answer goes in the library**, kept or rejected, in his words:
   `python3 app/art/review.py add ID file.png --kind beast --verdict rejected --words "..."`.
   The bar is only as sharp as the library is current.

## The library

`docs/media/bar/verdicts.json` lists every piece: its kind (beast, hero, machine, place, layout),
Noah's verdict, his words and the date, and a line of Claude's reading of why, which may be wrong.
A row needs a verdict he gave himself; a thread's own opinion of a piece never goes in.
`python3 app/art/review.py wall out.png` lays the whole library on one sheet: look at it before
drawing anything.

What it shows, as a reading and not a rule: every beast he kept came from a picture he supplied or
has a body in motion; every machine and hero he kept is small, has one idea and a face or a lamp
that looks somewhere; what he rejected is mostly bigger, stiffer and built from parts.

## What was measured

**December (2026-12-21), whole subjects held back.** The reader never saw a piece from the same job
as one it judged. Fresh readers, one run each unless said.

| the test | with his verdicts shown | without |
| --- | --- | --- |
| 18 scenes: the ring, the lairs, the bases, the shops, the cove, the reeds | 11 as he did | 12 |
| 17 sprites: beasts, machines | 10 | 9 |
| both, against always saying "rejected" (21 of 35) | 21 | 21 |
| his pick among finished options, 9 rounds no later picture gave away (luck: about 3) | 4 and 4 | 4 and 5 |

- What readers liked and he did not: the frozen fall and the den arch (built, dramatic), the boar,
  the humped bear. What he kept and they turned down: all but one of the ring's rounds, the perch,
  the reeds, the pump.
- Where a scene set mixed kept and rejected, they still ranked most kept ones higher (20 of 24
  pairs with his verdicts, 22 without). They see what is weak. They do not know where his line is,
  and among finished options they do not know which he will take.
- Eighteen pick rounds were asked, and nine had to be thrown out: readers worked the answer out from
  later rounds in the same folder. One subject per folder, always.
- Small samples. They rule out a judge that is right nine times in ten, not a slight edge.

**November (2026-11-17), siblings shown.** A fault list alone ranked a kept piece above a rejected
one in 7% to 52% of pairs (4 readers). With his verdicts first, readers called 23 of 26 as he did,
but the pieces shown and the pieces judged came from the same jobs (one boar round hidden, the ibex
and badger of the same round shown as rejected). That is the second-round use above and says
nothing about a new subject.
