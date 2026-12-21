# A whole frame that looks good

For a picture of a place: concept art of a world, a level, a camp, a title scene. A sprite is judged
alone; a frame is judged as one picture, and good sprites set down on bright snow are not one.
The tool is `app/art/scene.py`; its header lists the commands. It paints stills in the game's grid
and style from the game's own sprites. It does not build the place in the running game: that is
"Terrain and places" in [kinds.md](kinds.md), and steps 1, 2 and 6 here serve it too.

Worked examples, painter and result: `/mnt/project-files/scene-method/work/src/gate.py` (dusk),
`bridge.py` (noon) and `clash.py` (two armies by day, made of the game's own units), shown in `docs/media/scenes/`. Copy the nearer one and change it.

## 1. One sentence, one star

Write who is where and what they are about to do: "Four small travellers come out of the dark to a
gate too big for them." Then name the one spot the eye lands first (`FOCUS`). If the sentence has
no person or no size in it, the frame will be a map.

## 2. Plan in flat greys, before any detail

`PLANS` holds two or three layouts, each five to eight flat shapes in values 0 (black) to 4 (white).
`scene.py plan` shows them side by side at thumbnail size. Pick the one that already works.

- **Three masses**: one big dark, one big middle, one small light, never in equal shares. The
  light one is, or points at, the star.
- **By day the snow is the light mass, so find the dark one**: a chasm, a cliff in shade, a wall,
  open water, a forest mass, a cloud's shadow over the near ground. Without it a day frame is blank
  paper with stickers on it.
- **Star off centre**, with something long (a road, a beam, a river, tracks, a rope) leading to it.
- **Near, middle, far.** Dark near shapes cut by the frame's bottom corners, the story in the
  middle, a paler world past it. All of it in the game's camera, tops and south faces. There is no
  sky: far ground needs its own shadows, a road, tracks, or it reads as sky.
- **Something enormous**, cut by the frame's edge, beside a 16 px hero.

## 3. Light is one decision

Pick a `KEY` (or write one: five steps from deep shade to full light). Shade leans to the sky's
colour and light to the sun's; the gap between them is what glows.

- Paint every material in its own daylight colours, then lay light over it as shapes (`light`,
  `shade`, `beam`). Never paint a surface already dark.
- One source. Every shadow runs from the same point (`cast`), long ones at dusk.
- Light has the shape of what it came through, and dims in two or three steps whose edges follow
  the ground. Never rings round a point.
- On a wall, light and shade step along the joints of the stone (`cut`), not across it in a curve.
- One warm thing in a cool frame, or the reverse. Keep the built thing in a different material
  colour from the rock it stands in.

## 4. Paint back to front

Floor, far ground, the big built thing, the light on the ground, side masses, small things, people,
near trees, air. The brushes: `raise_` (stand any footprint up: its top and the walls that face
you), `masonry`, `crag`, `drift`, `snowcap`, `icicles`, `sprite`, `save`/`restore` (to put a thing
behind another, or cut an arch).

- **Detail gathers at the star; the rest rests.** A wall is mostly plain, with seams in patches.
- **Break every ruled edge nature made** (`rough`), and none that a mason made.
- **Where two things meet, make the join**: a drift against the wall's foot, a post at the bridge's
  end, a worn path. A cut edge on snow reads as pasted.
- **People** come from the game (`node app/art/cut.js --out W/refs --heroes`), apart from each
  other, on the lightest ground there is, so their outline reads. Each is doing a part of the sentence.
- **Armies**: two solid team colours, small bodies apart by their own width, big ones on the flanks,
  a thinning column behind each, and open pale ground under all of it. The fight itself is a line of
  solid flashes of mixed size, not thin sparks.
- Newly drawn animals have missed Noah's bar: use the game's, or a shape in shadow.

## 5. Look, then look at the faults

After every paint open `frame-2x.png` first, then crops at 4x, and only then `read.png`: values in
five steps, the squint, where the eye is pulled, and the plan beside them. Its lines name plain
faults (FLAT, ONE VALUE, NO REST, WRONG STAR, PLAN LOST). No line means no plain fault, **not** that
it is good; and WRONG STAR by a little can be one odd-coloured prop your own squint does not mind. `scene.py read any.png --at K` does the same for a screenshot or a frame from `see.js`
(K is its screen px a world px).

Fix the biggest shape that is wrong first. Expect three to five paints.

## 6. One blind reader

Give a fresh subagent the bare frame among three or four other frames of the game, under names that
say nothing. Ask for each: what is happening, where the eye goes first and second, the biggest
thing wrong, any mistake with its x,y; then a ranking. It passes when the reader tells your sentence
back. Fix each mistake it points at that you can see too. Its ranking is not Noah's taste: he
decides, from the picture, labelled STAGED.
