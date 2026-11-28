'use strict';
// The title's pages: WIKI, PATCH NOTES and ROADMAP under one row of tabs,
// opened from the PATCH_TXT tag (js/ui/menu.js). The wiki is a screen of its
// own (js/ui/wiki.js); PATCH NOTES and ROADMAP share the notes screen below.
// ------------------------------------------------------------ the pages' tabs
// One row of three words at scale 2 across the top of the view, drawn once
// over whichever of the two screens is up (renderTitle, js/ui/menu.js), so a
// switch between them cross-fades the page and never the row. The open one
// is gold over the gold rule, the rest dim, lighter under the pointer. On
// the keys the row is one walk left to right: the wiki's own pages, then
// PATCH NOTES, then ROADMAP (wikiKey, notesKey). The last tab, KITCHEN, is a
// link, not a page: a click opens the Softfall Kitchen website (how the game
// gets made) in the browser, and its small arrow says it leaves the game.
const PAGE_TABS = ['WIKI', 'PATCH NOTES', 'ROADMAP', 'KITCHEN'];
const PAGE_LINK_TAB = 3; // the tab that opens KITCHEN_URL
const KITCHEN_URL = 'https://aptyll.github.io/softfall-kitchen/';
const PAGE_LINK_ARROW = 16; // the link tab's arrow (10 px) and the gap before it, at scale 2
const PAGE_TAB_GAP = 28;
const NOTES_TOP = 12; // the row's top edge: the pages are the whole view, so it hugs the top
// which tab is open: the wiki's screen, else the notes screen's own pick
function pageTabOpen() { const m = state.menu; return m.screen === 'wiki' ? 0 : m.notesTab ? 2 : 1; }
function pageTabsLayout() {
  const ws = PAGE_TABS.map((t, i) => pixelTextWidth(t, 2) + (i === PAGE_LINK_TAB ? PAGE_LINK_ARROW : 0));
  let x = Math.round((VIEW_W - ws.reduce((s, w) => s + w, 0) - PAGE_TAB_GAP * (ws.length - 1)) / 2);
  return PAGE_TABS.map((text, i) => { const r = { i, text, x, y: NOTES_TOP, w: ws[i], h: 10 }; x += ws[i] + PAGE_TAB_GAP; return r; });
}
// the tab under (mx, my), or -1
function pageTabHit(mx, my) {
  for (const r of pageTabsLayout()) if (ptInRect(r, mx, my, 6, 4)) return r.i;
  return -1;
}
// open tab i from whichever page is up: the wiki is its own screen with its
// own song, the other two are the notes screen's
function openPageTab(i) {
  if (i === PAGE_LINK_TAB) { SFX.place(); window.open(KITCHEN_URL, '_blank', 'noopener'); return; }
  const m = state.menu, from = pageTabOpen();
  if (i === from) return;
  if (i === 0) { beginWiki(); return; }
  if (from === 0) leaveWiki('notes'); else SFX.pickup();
  m.notesTab = i - 1; m.notesSel = 0; m.keyNav = false;
  notesScroll = 0;
}
function drawPageTabs(a) {
  const m = state.menu, open = pageTabOpen();
  const lift = Math.round((1 - a) * 20);
  const ready = (m.screen === 'wiki' ? m.wikiT : m.notesT) >= 1 && mouse.inside;
  const hot = ready ? pageTabHit(mouse.x, mouse.y) : -1;
  ctx.globalAlpha = a;
  for (const r of pageTabsLayout()) {
    const on = r.i === open;
    const col = on ? '#ffd95c' : r.i === hot ? '#cfe0ff' : '#5a6690';
    drawPixelTextShadow(ctx, r.text, r.x, r.y - lift, col, on ? '#3c2a1e' : 'rgba(8,12,28,0.9)', 2);
    if (r.i === PAGE_LINK_TAB) drawLinkArrow(r.x + r.w - 10, r.y - lift, col);
    if (on) drawGoldRule(r.x + (r.w >> 1), r.y + 15 - lift, (r.w >> 1) + 8, a);
  }
  ctx.globalAlpha = 1;
}

// a small arrow up and to the right, as tall as the tab's letters at scale 2,
// with the same drop shadow: this tab leaves the game
const LINK_ARROW = ['.####', '...##', '..#.#', '.#..#', '#....'];
function drawLinkArrow(x, y, col) {
  for (const [dx, c] of [[2, 'rgba(8,12,28,0.9)'], [0, col]]) {
    ctx.fillStyle = c;
    LINK_ARROW.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') ctx.fillRect(x + i * 2 + dx, y + j * 2 + dx, 2, 2); });
  }
}

// ------------------------------------------------------------ roadmap
// What is left to build, in plain words: sections of to-do lines, each a
// box (open: to do; gold and full: done) and its words. A done line stays,
// dim, until the patch that shipped it is on the notes. Write it as a player
// reads it, the way PATCH_NOTES are. It folds like the notes (NOTES_GROUPS
// below), every section open at first.
const ROADMAP = [
  ['MULTIPLAYER', [
    [0, 'A PLAYER JOINING MID-MATCH NO LONGER FREEZES THE HOST FOR HALF A SECOND'],
  ]],
  ['AFTER LAUNCH', [
    [0, 'SOFTFALL IN GERMAN, RUSSIAN, CHINESE (SIMPLIFIED), PORTUGUESE, FRENCH, JAPANESE AND SPANISH'],
  ]],
];

// ------------------------------------------------------------ patch notes
// The PATCH NOTES tab (menu.screen = 'notes', notesTab 0, eased on notesT
// like the wiki): the whole view under a dark veil, the tabs over it, and
// under them one column of folding groups, newest first: every patch in
// PATCH_NOTES (js/ui/menu.js), folded into its tenth (0.390 - 0.391,
// 0.380 - 0.389, ...) with the newest open, built off the list itself so a
// new patch needs no line here; a note with a picture shows it under its
// text. Below them the DIGEST - PATCH_DIGEST, written by hand: the recent
// patches condensed into short lines by what a player notices, each with the
// patch it came in, folded. A group is a chevron and its name; a click (or
// Enter on the keys' pick) folds it. The ROADMAP tab (notesTab 1) is the
// same column over ROADMAP's sections. Which groups are open lives in
// notesOpen for the session only.
const PATCH_DIGEST = [
  ['THE VALLEY', [
    ['MINIMAP: the round disc is back with its day ring; MINIMAP SIDE puts it bottom left', '0.999.3'],
    ['START: your side flies in on the eagle with the merchant and jumps off at the perch', '0.999.2'],
    ['TOWERS: a lane falls outer, inner, then its guard on the court; the eagle opens after one lane', '0.999.2'],
    ['BASE: an open stone court round the perch, a guard tower for each lane', '0.999.2'],
    ['CAMPS: robots sleep until hit, chase their hitter, a 6-tile leash ring; big ice robots on the creek; 6 camps', '0.999.1'],
    ['SHOP: RECOMMENDED is three items; your first trip shows what your starting gold buys', '0.999'],
    ['SNOW: tracks fade within seconds', '0.997'],
    ['BUSHES: step in and the whole bush goes see-through', '0.996'],
    ['MAP: the gold pump stands clean in its ring, no clutter round it', '0.995'],
    ['SURRENDER: 2 of 3 yes ends the match', '0.994'],
    ['HERO SELECT: one 15 s pick, no bans, first come first served, random if you never lock', '0.993'],
    ['MAP: the orca\'s cove above the top lane: ice to the walls, a waterfall, the orca up at 6:00', '0.992'],
    ['MAP: ragged pine groves, a creek of rough ice, robot camps only, bushes by the doors and camps', '0.992'],
    ['CAMPS: the stray robots are plain brass walkers with a slim iron face', '0.990'],
    ['WAVES: melee and ranged soldiers only, the ballista cart is gone', '0.988'],
    ['MATCHMAKING: solos and small parties fill one 3v3 before bots', '0.987'],
    ['BOTS: a bot shows its level bars in the hero select and on TAB', '0.987'],
    ['SHOP: a trading post behind your perch, the same walk from both lanes; buy from the rug', '0.986'],
    ['ZIPLINES: E under your cable rides out down the lane past your outer tower', '0.977'],
    ['CONTROLS: a click on a rival beats a held walk key', '0.976'],
    ['CONTROLS: ability keys always cast; points go on the +', '0.976'],
    ['CONTROLS: a key pressed early fires when the roll or cast ends', '0.976'],
    ['DEATH: live and lightly grey; one bar shows who downed you; watch allies', '0.975'],
    ['CAMERA: Y for a free camera that pans at the edge, F back to you', '0.975'],
    ['CAMPS: the robot camps are HEADLAMPS; amber lamps mean they are after you', '0.974'],
    ['SPEED: no more night lag in the reeds', '0.973'],
    ['CAMPS: a camp you leave runs home fast and heals', '0.972'],
    ['SHOP: BUY shines when you can afford it', '0.970'],
    ['ESC MENU: the hub\'s graphite look', '0.969'],
    ['SHOP: UNDO takes back your last buy or sale', '0.968'],
    ['SHOP: three big recommended items, each with why', '0.967'],
    ['SOLDIERS: a thrown snowball flies all the way and splats', '0.966'],
    ['MINIMAP: the whole map as a square, bottom right', '0.965'],
    ['MAP: two lanes and a jungle between, two towers a lane', '0.963'],
    ['CAMPS: wolves up top, scrap robots below, orca and bear in their pits', '0.963'],
    ['The perch stands on the ground from the start', '0.963'],
    ['DOWNED BY: the hero who downed you, under the respawn clock', '0.960'],
    ['SHOP: its own key, B; E is only for tools and ziplines', '0.960'],
    ['ATTACK: click a rival to attack it; shots home in', '0.959'],
    ['ROLL: a rolling hero curls up in their own colours', '0.957'],
    ['CAMPS: a hit camp shows its leash ring, red as it gives up', '0.956'],
    ['Four weapons sized to their hero: greatsword, dirk, two staves', '0.954'],
    ['Starter items: a first buy for every hero', '0.953'],
    ['Bolder ability icons for eight heroes', '0.949'],
    ['NIGHT: buildings burn no lamps; moonlight on the pines stays', '0.948'],
    ['Bolder item icons: rods, knives, staffs, the bow and the axe', '0.947'],
    ['ROOST: the floor where the bird heals is lit in your side colour', '0.944'],
    ['Clearings in the woods keep a few felled stumps by the trees', '0.927'],
    ['REPLAY on the DEFEAT screen shows the last four seconds again', '0.925'],
    ['A kerbed stone round where the lanes cross outside each base', '0.924'],
    ['Felled stumps scatter instead of standing in rows', '0.922'],
    ['The orca\'s pool is frozen like the river', '0.921'],
    ['NIX, BELLA, FALCO, FABER and ARCUS: clearer SNOW CLOUD, SQUALL, PERFECT PARRY, KNIFE FAN, SPARK, TWIN NOCK and GATHER UP', '0.920'],
    ['The fog\'s edge rounds off where two sight circles meet', '0.919'],
    ['A few felled stumps rest on the open snow beside each lane', '0.918'],
    ['A waypost stands beside each base fork, where the lanes part', '0.917'],
    ['Each forest wall corner slants off by its own amount', '0.916'],
    ['EAGLE: a blow knocks a white feather loose, no red specks', '0.915'],
    ['The forest walls\' square corners slant off', '0.914'],
    ['SURRENDER: no blind presses while the bird flies off', '0.913'],
    ['HURT: the screen edge darkens on a blow, no red wash', '0.912'],
    ['HIEMS\'s WHITEOUT shows wind-driven snow', '0.911'],
    ['RUPES and SALVIA: SHOULDER ploughs a furrow in the snow, POULTICE is a tied linen bundle with sage', '0.910'],
    ['POTION: green hearts lift off the body while it heals', '0.908'],
    ['AURA\'s THE CURTAIN is drawn as solid ribbons of light', '0.907'],
    ['ROOST: no ring, a white feather settles on the hero the bird is mending', '0.906'],
    ['Down when your side wins? You get VICTORY now', '0.905'],
    ['FORTIVA\'s DEFIANT HEART shows as gold chains and a heart plate on her chest', '0.904'],
    ['RECALL: a hero the bird sets down arrives in its feathers', '0.903'],
    ['SHOP: RECOMMENDED keeps its boots on a narrow screen', '0.902'],
    ['The fog along a cable has a clean straight edge', '0.900'],
    ['Nix sweeps up a trail of drift snow with DRIFT STEP, and Velox cuts skate lines and throws up ice on a LONG RUN', '0.899'],
    ['SHOP: RECOMMENDED shows its items at twice the size', '0.898'],
    ['FALCO\'s STOOP shows him carried by his hawk, with a shadow that crosses the snow', '0.897'],
    ['The road runs whole to the pillars of each gate in the stone ring', '0.896'],
    ['A lost match goes straight to DEFEAT', '0.895'],
    ['AURA: DRIFTING LIGHT is a light with rays and a trail', '0.894'],
    ['LIGNUM: BARK SKIN grows over him as a furrowed trunk', '0.894'],
    ['Night frames on the mid ring draw four times faster', '0.893'],
    ['ARMATOS braces behind a real legion shield', '0.892'],
    ['Each bay stands in its own clearing at the edge of the base, no longer half hidden in the pines', '0.891'],
    ['Two keys that showed nothing now read: flames in the hands of Ignia for WARM HANDS, and a linen cape on the ally Salvia wraps with WARM CLOAK', '0.890'],
    ['The logo shows the instant the game opens', '0.889'],
    ['HIEMS clear ice, LUCERNA lantern and SALVIA thaw lie on the snow as ice, light and melt instead of flat discs', '0.888'],
    ['SAGITTA sight is a pale thread with a sparkle on the first body in its path', '0.887'],
    ['FALCO\'s hawk has a dark hood, a pale breast and a tail', '0.886'],
    ['Lignum fells a whole snowy pine with TIMBER: boughs, a pine shadow as it tips, and snow thrown up where it lands', '0.885'],
    ['ARCUS\'s bow has a pale string and lighter wood', '0.884'],
    ['LUCERNA crook winds up as lamplight on the snow, MARIS harpoon as a thick cord, ARCUS volley as soft fading paths', '0.883'],
    ['Hog hut: a whole snow roof, a doorway and a warm window', '0.882'],
    ['Nix holds her ice dirk point up at the ready, and it shows clearer on snow', '0.881'],
    ['FALCO\'s knife is longer and paler, and his hawk stands clear of his hat', '0.880'],
    ['Buildings: the tower merlons and the pump works carry snow', '0.879'],
    ['Aimed keys of IGNIA, NIX, HIEMS and ARMATOS wind up as strips of thaw, frost and trodden snow instead of thin lines', '0.878'],
    ['ARCUS\'s VOLLEY wind-up shows arrowheads you can read', '0.876'],
    ['Nix wears a pale ice scarf, so only her side colour stands out on her', '0.875'],
    ['Barracks: a load of snow on the roof', '0.874'],
    ['The stumps round each roost lie scattered where the eagle came down', '0.873'],
    ['CLIVUS ROPE RING is a roped pen of stakes, and MARIS UNDERTOW is three waves closing in', '0.873'],
    ['FIRST MATCH: THE COACH TEACHES RECALL THE MOMENT YOU ARE HURT', '0.872'],
    ['Nix, Lignum, Salvia and Varro show more of their side colour from behind', '0.871'],
    ['BELLA\'s marks over a head keep their size behind ?fine=1', '0.870'],
    ['Jungle: lines of animal prints run between the camps, and the wind has cut thin ridges in the open snow', '0.869'],
    ['BELLA\'s parry blade and precision pips on half px behind ?fine=1', '0.867'],
    ['Each bay stands on a kerbed round of paving', '0.866'],
    ['A blow or a fall leaves a few low scuffs on the snow instead of a dotted ring', '0.864'],
    ['Rupes swings his ice maul at the length he carries it', '0.863'],
    ['BELLA\'s flat spatha drawn at 32 px behind ?fine=1', '0.862'],
    ['The pines round each jungle camp can no longer be chopped open either', '0.860'],
    ['HIEMS and AURA show their team colour from behind', '0.859'],
    ['FIRST MATCH: THE COACH POINTS AT BUY ON YOUR FIRST SHOP VISIT', '0.858'],
    ['Zipline posts stand in drifted snow', '0.857'],
    ['Your stat sheet waits for the counter to close instead of covering it', '0.856'],
    ['Deep forest: old pines stand taller under snow, with a rare dead snag; the fallen pine carries a snow load you can see', '0.855'],
    ['HIEMS and AURA at 32 px: team colour into the shoulders from behind', '0.854'],
    ['Lignum swings the same single-bit axe he carries', '0.853'],
    ['The jungle\'s pine walls can no longer be chopped open', '0.852'],
    ['Banners no longer draw over the open shop', '0.851'],
    ['The death screen shows the face and name of the hero you are watching', '0.851'],
    ['Kill feed rows carry a team bar', '0.851'],
    ['FIRST MATCH: A DEATH SHOWS ITS LESSON WHILE YOU WAIT TO RESPAWN', '0.850'],
    ['The stone ring\'s brush drifts are smaller and stand clear of the road and the wall', '0.849'],
    ['BELLA\'s slanted spatha drawn at 32 px behind ?fine=1', '0.848'],
    ['Varro carries the same spear he thrusts, its tip no higher than his ears', '0.847'],
    ['The Tab scoreboard is bigger and shows each hero with a face and items', '0.846'],
    ['HIEMS at 32 px behind ?fine=1: both looks, rolls and snowflake staff', '0.845'],
    ['ABILITY UNLOCKED WORD IS EASIER TO READ', '0.844'],
    ['Each eagle roosts on a kerbed stone round at the heart of its base', '0.843'],
    ['The frozen river has clear banks and wind-swept snow on its ice', '0.842'],
    ['FABER at 32 px behind ?fine=1: both looks, rolls and gear staff', '0.841'],
    ['FIRST MATCH: BEFORE THE FIRST WAVE THE COACH POINTS UP YOUR LANE', '0.840'],
    ['Maris keeps the hooked barb and line on her harpoon when she thrusts it', '0.839'],
    ['Brush reeds in three tones; a beast in the brush stays in sight', '0.838'],
    ['The found mark shows at the feet instead of hiding behind the health frame', '0.837'],
    ['BUCINA at 32 px behind ?fine=1: both looks, rolls and horn', '0.836'],
    ['Burning shows as flames off the shoulders; the tangle is a cord with stone weights', '0.835'],
    ['Lane edges end on whole flagstones, and tower kerbs join the lane', '0.834'],
    ['The black bear has a lair yard; the pump walk is laid planks', '0.833'],
    ['HERO PICK: CALLING AND TRICK CARDS NO LONGER COVER LOCK IN', '0.832'],
    ['AURA at 32 px behind ?fine=1: body, roll and star-glass', '0.831'],
    ['A struck soldier no longer washes white', '0.830'],
    ['Slow shows as ice on the feet; a stunned hero slumps and sways', '0.830'],
    ['The gold pumps stand in a worked yard with a board walk to the lane', '0.829'],
    ['Each tower stands on a clean kerbed round of paving', '0.828'],
    ['FIRST MATCH: THE COACH TEACHES ABILITIES AND LAST HITS IN THE LANE AND SHOP WHEN YOU ARE HOME', '0.826'],
    ['The M map is bigger, and the frozen river shows clear blue on it and on the minimap', '0.824'],
    ['Smoother frames in the first seconds after landing', '0.823'],
    ['FALCO is drawn at 32 px (body, roll, knife, hawk, glove), waiting behind the fine-art switch', '0.822'],
    ['Soldiers fighting soldiers no longer show damage numbers; hero blows still do', '0.821'],
    ['Nix swings a dirk the size of the one she carries', '0.819'],
    ['CLIVUS is drawn at 32 px (body, roll, ice axe), waiting behind the fine-art switch', '0.817'],
    ['EVERY TOWER STANDS IN ITS OWN CLEARING', '0.816'],
    ['TOWERS: A WRECKED TOWER SHUDDERS AND COMES DOWN IN DUST AND STONES', '0.814'],
    ['THE PICK ABILITY CARD STANDS CLEAR OF THE ICONS AND LOCK IN', '0.812'],
    ['SHOTS: A SHORT STREAK BEHIND EVERY ARROW, BOLT AND STONE, NO MORE DOTS', '0.811'],
    ['TOWERS: A SIGHT LINE RUNS FROM THE GUN TO THE HERO IT IS ABOUT TO SHOOT', '0.811'],
    ['ARCUS is drawn at 32 px (body, roll, a finer longbow), waiting behind the fine-art switch', '0.810'],
    ['ABILITY WORDS AND SHOP NUMBERS SHOW ONLY ON YOUR OWN SCREEN', '0.808'],
    ['MOONLIT PINES AT NIGHT', '0.807'],
    ['Nix carries her dirk clear of her face', '0.806'],
    ['THE RING\'S GATES ARE DRESSED STONE SLABS', '0.805'],
    ['TOWERS CATCH THE DAWN AND DUSK LIGHT', '0.804'],
    ['THE COACH SHOWS EACH LESSON ITS LINE ONCE', '0.803'],
    ['BELLA is drawn at 32 px (both looks, roll, spatha), waiting behind the fine-art switch', '0.801'],
    ['BRUSH PATCHES ARE RAGGED, NOT OVALS', '0.800'],
    ['Sagitta carries her arbalest under her arm, so it no longer covers her face', '0.799'],
    ['FLAGSTONES SHOW WEAR', '0.798'],
    ['STAFF SHOTS: IGNIA, AURA, SALVIA, LUCERNA, HIEMS AND BUCINA EACH SHOOT THEIR OWN SHAPE', '0.797'],
    ['BRUSH PATCHES ARE FULL OF REEDS', '0.796'],
    ['AN EAGLE SHADOW PASSES OVER THE TITLE', '0.795'],
    ['TOWERS AND THE STALL KEEP A LIGHT AT NIGHT', '0.793'],
    ['A FALLEN PINE ON EACH RIVER BANK AND A LONE PINE AT EACH CORNER MARK WHERE YOU ARE', '0.792'],
    ['RECALL: FEATHERS IN YOUR SIDES COLOUR GATHER ROUND YOU, NO RING ON THE SNOW', '0.791'],
    ['LEVEL UP: GOLD LIGHT CLIMBS YOUR HERO AND THE LEVEL PLATE BLINKS', '0.791'],
    ['THE COACH POINTS THE WAY TO YOUR LANE', '0.790'],
    ['LANE GRASS GROWS IN CLUMPS', '0.789'],
    ['Bucina keeps the horn at her lips while it sounds; Bella\'s parry shows a single blade', '0.788'],
    ['Maris and Varro keep a hand on the spear when they thrust', '0.787'],
    ['PINES WARM WITH THE SNOW AT DAWN AND DUSK', '0.784'],
    ['BEAR AND ORCA BUFFS RISE AS MOTES ROUND THE HERO INSTEAD OF A RING OF DOTS', '0.783'],
    ['Heroes no longer cast empty handed: the blade is drawn back and then driven at the aim', '0.782'],
    ['Faber\'s staff is shorter than Aura\'s and Hiems\'s, its gear clear of the health bar', '0.781'],
    ['THE DEEP FOREST HAS RIDGES AND HOLLOWS', '0.780'],
    ['Staff heroes gather the staff up and then thrust it forward when they cast', '0.779'],
    ['Clivus\'s ice axe head and Arcus\'s hat read clearly at a glance', '0.778'],
    ['EVERY WEAPON SWINGS ITS OWN WAY: A SPEAR THRUSTS, AN AXE CHOPS, A HAMMER KNOCKS UP SNOW', '0.777'],
    ['A SMALL SPARK ON EVERY BLOW THAT LANDS ON A HERO', '0.777'],
    ['THE SHOP OPENS ON WHAT YOUR GOLD BUYS NOW', '0.776'],
    ['THE SIGHT EDGE STEPS DOWN IN TWO BANDS', '0.775'],
    ['Bucina raises the horn to her lips when she attacks or casts', '0.773'],
    ['PINE STANDS THROW ONE MASS OF SHADE', '0.772'],
    ['Aura\'s staff top is a gold star, clearly apart from Hiems\'s blue snowflake', '0.771'],
    ['THE TITLE STANDS BY THE FROZEN RIVER', '0.770'],
    ['Clivus and Arcus have proper side views and Arcus a proper back', '0.769'],
    ['THE FROZEN RIVER HAS ITS OWN ICE: A CHANNEL, STREAKS AND CRACKS', '0.768'],
    ['SOLDIERS BREAK APART AND BEASTS SINK INTO THE SNOW WHERE THEY FALL', '0.767'],
    ['Salvia, Lignum, Maris and Velox each carry something you can tell apart at a glance', '0.766'],
    ['HOG HUTS HAVE A YARD, A PATH AND A WOODPILE', '0.765'],
    ['TITLE HEROES STAND ON OPEN SNOW, CLEAR OF THE WORDS', '0.764'],
    ['A CLEAR STRIP OF SNOW BETWEEN EVERY LANE AND THE WOODS', '0.763'],
    ['STUMPS IN THREE CUTS, NO LONGER IN ROWS', '0.762'],
    ['Hiems\'s staff top is a clear snowflake; resting staves show their whole head from the front', '0.761'],
    ['LANES KEEP A CLEAN STRAIGHT EDGE', '0.759'],
    ['Lignum, Rupes, Sagitta, Varro and Velox have proper side views, Velox carries a real staff sling and Lucerna a caged lantern', '0.758'],
    ['SIXTEEN ABILITIES REDRAWN: NO DISCS, NO DOTTED LINES, ICE AND SNOW THAT LOOK LIKE ICE AND SNOW', '0.760'],
    ['THE TEAM MARK UNDER A HERO IS ONE THIN RIM, SO BOOTS SHOW', '0.760'],
    ['Fortiva, Bucina and Faber carry weapons that are their own: a chained blade, a coiled horn, a brass gear', '0.756'],
    ['BAYS AND THE STALL STAND ON PAVING', '0.755'],
    ['FIRST MATCH: ONE CLICK TO THE HERO PICK, A MINUTE TO CHOOSE', '0.754'],
    ['A DESIGNED JUNGLE, A FROZEN RIVER, NO FISH, A STRAIGHT MID', '0.753'],
    ['BELLA: A SHORT ONE-HAND SPATHA', '0.752'],
    ['RUNNING FEET LIFT OFF THE SNOW', '0.751'],
    ['WOLF DENS HAVE A TRODDEN YARD AND PAW TRAILS', '0.750'],
    ['HERO PICK SHOWS THE HERO\'S TITLE AND ABILITIES. FIRST MATCH: NO BANS, BIGGER COACH', '0.749'],
    ['TRODDEN SNOW PACKS FLAT; REEDS STAND IN CLUMPS', '0.748'],
    ['FALCO: HAWK ON HIS GLOVE, KNIFE IN HIS FIST', '0.747'],
    ['RUPES: A REAL HAMMER HEAD. VARRO: A CLEAN SPEAR BLADE', '0.746'],
    ['IGNIA\'S WILDFIRE ICON IS A FIELD OF FLAMES', '0.745'],
    ['HEROES LEAN INTO A RUN, CLOTH TRAILS BEHIND', '0.744'],
    ['AURA, HIEMS: SHAPED BACKS AND SIDES', '0.743'],
    ['CLEAN SNOW DRIFTS, NO CHECKER PATTERN', '0.742'],
    ['EVERY ABILITY HAS ITS OWN LOOK: NO MORE RINGS AND DOTTED LINES', '0.741'],
    ['CLEANER BAR: LEVEL-UP TABS, GREY UNLEARNED ABILITIES, SMALLER EAGLE BAR', '0.741'],
    ['ARCUS: BOW AT HIS SIDE, DRAWN WITH STRING AND ARROW', '0.740'],
    ['FIVE HEROES SIDE-ON: A NECK, A SHOULDER AND AN ARM', '0.739'],
    ['TOWERS STAND ON PAVED ROUNDS; ZIPLINES ARE ROPE', '0.738'],
    ['TITLE SCREEN: TEN HEROES FACE OFF ON THE ICE, IN DAYLIGHT', '0.737'],
    ['SAGITTA: A REAL CROSSBOW AT HER HIP. NIX: DIRK HELD POINT DOWN', '0.736'],
    ['LANES END ON WHOLE STONES UNDER A SNOW LIP', '0.735'],
    ['PINE WALLS READ AS A FOREST: THREE HEIGHTS, DARK FLOOR', '0.734'],
    ['ITEM ICONS GLOW IN THE COLOUR OF WHAT THEY GIVE', '0.733'],
    ['FORTIVA: NO KNEELING LANDS AND HITS AGAIN', '0.731'],
    ['NEW ABILITY ICONS: EACH HERO IN ITS OWN COLOUR, A MARK FOR WHAT IT DOES', '0.730'],
    ['FLAGSTONE LANES', '0.729'],
    ['NO CLOUDS ON THE EAGLE RIDE IN', '0.728'],
    ['ZIPLINES LAND PAST THE TOWER; MID CABLES EVEN', '0.727'],
    ['ONE DEATH, ONE REPLAY: A 1V1 LOSS NEEDS ONE ESC', '0.726'],
    ['YOUR RING AND HEALTH BAR WEAR YOUR TEAM\'S COLOUR', '0.725'],
    ['NEW END SCREENS: YOUR TEAM AS A BOARD, DAMAGE AS BARS', '0.724'],
    ['BERRY BUSHES REMOVED', '0.723'],
    ['FEWER FISH IN THE RIVER', '0.722'],
    ['EVERY HERO GRIPS THEIR WEAPON IN A HAND, LEANING THE WAY THEY FACE', '0.721'],
    ['1V1 END SCREENS SAY HOW IT ENDED: FIRST STRIKE, 100 SOLDIERS OR FIRST TOWER', '0.720'],
    ['LIGHTER LABELS OVER HEROES: BODIES READ FIRST', '0.718'],
    ['ARCUS: BOTH TWIN NOCK ARROWS HIT WHAT YOU AIM AT', '0.716'],
    ['NO SCREEN SHAKE; SOLDIERS CARRY NO FLAG, MELEE SOLDIERS RAM', '0.714'],
    ['A CALMER MIX: FEWER CHOPS AT ONCE, QUIETER LANE FIGHTS', '0.713'],
    ['ONE MAP FOR EVERY MATCH', '0.709'],
    ['HEROES BREATHE STANDING STILL; HAIR, CAPES AND ROBES SWING BEHIND A STOP OR TURN', '0.708'],
    ['BIG HITS SPARK AND KICK UP SNOW; HEROES STAY SOLID WHEN HIT; ATTACKS NO LONGER PUSH PLAYERS', '0.707'],
    ['EVERY MATCH OPENS WITH ONE SHOT: OVER THE CLOUDS, DIVE IN, THE CREW LEAPS OFF TOGETHER', '0.706'],
    ['BLADES WIND UP AND SWING WITH A SOLID SWISH; STAVES RISE ON A CAST', '0.704'],
    ['YOUR BAR IS GREEN, HEROES WEAR A TEAM RING, BODIES STAY LIT AT NIGHT', '0.697'],
    ['EAGLE SKINS CUT: COINS SPENT ON THEM ARE REFUNDED', '0.695'],
    ['THE ORCA BITES SOFTER AND HAS LESS HEALTH', '0.693'],
    ['EVERY VALLEY GROWN AFRESH: PONDS AND RIVERS REDRAWN', '0.692'],
    ['BELLA CARRIES HER SWORD AT THE READY; EVERY HERO IS BUILT TO ONE SCALE', '0.691'],
    ['THE SIEGE SOLDIER IS A BALLISTA CART THAT SHOOTS BOLTS', '0.688'],
    ['THE ORCA\'S POOL IS ROUGH ICE: BLADES CAN FIGHT THE ORCA', '0.687'],
    ['TRAIL SKINS REFUNDED; SKINS SCREEN IN HERO GRID ORDER', '0.684'],
    ['RANKED OPEN FROM THE FIRST BOOT', '0.680'],
    ['HEROES HOLD THEIR WEAPONS THE SAME WAY IN EVERY FACING; NO MORE BLADES HELD OUT LEVEL', '0.678'],
    ['ASSASSINS BUILD FOR BURST; MARKSMEN KEEP THE MOST STEADY DAMAGE LATE', '0.675'],
    ['EAGLES AND BAYS STAND OUT ON BOTH MAPS', '0.673'],
    ['NO MERCH TAG OVER THE MERCHANT', '0.672'],
    ['TWO CONTROL SCHEMES: WASD OR CLICK TO MOVE', '0.671'],
    ['BOTS FIGHT THE ORCA', '0.670'],
    ['EVERY HERO\'S SKINS TAB IS ON SCREEN', '0.669'],
    ['THE KILL FEED NAMES BOTS BY THEIR HERO', '0.668'],
    ['THE END SCREEN\'S STORY LINES PRINT WHOLE NUMBERS', '0.667'],
    ['ONLINE SCREENS MATCH THE HOST EXACTLY AGAIN', '0.666'],
    ['THE HUNTER AND THE WARRIOR ARE GONE; OLD HERO AND WEAPON SKINS REFUNDED', '0.665'],
    ['THE ORCA COMES UP AT 20:00: FELL IT TO PUSH', '0.664'],
    ['THE ORCA LIVES IN ITS OWN POOL, TOP LEFT OF THE MIDDLE', '0.662'],
    ['ONE BEAR: OUT AT 5:00, EACH KILL +5% TEAM DAMAGE FOR GOOD', '0.662'],
    ['THE VALLEY IS A FIFTH BIGGER, EVERYTHING ON IT SPREAD OUT', '0.661'],
    ['SALVIA, HIEMS AND FABER CARRY THEIR STAFF THEIR OWN WAY', '0.660'],
    ['VARRO, BUCINA, FABER AND SAGITTA SHOW MORE OF THEIR SIDE\'S COLOUR', '0.660'],
    ['AURA AND LUCERNA SHOW THEIR SIDE\'S COLOUR FROM BEHIND', '0.659'],
    ['CLEAN LANES THAT READ AT NIGHT; TOWERS ON BOTH MAPS', '0.658'],
    ['BALANCE: AP ITEMS GIVE 3X; FABER DOWN; HUNTER, AURA, HIEMS, WARRIOR, ARMATOS, VELOX UP', '0.657'],
    ['THE HERO GRID SHOWS ONLY HEROES YOU CAN PICK', '0.656'],
    ['The shop fits 4:3 and 5:4 screens', '0.655'],
    ['PICK A CALLING AND TWO TRICKS IN CHAMP SELECT, EACH TRICK ON ITS OWN KEY', '0.654'],
    ['11 NEW ITEMS; RECOMMENDED BUILDS SHOW WHAT PLAYERS PICK AND WIN WITH', '0.653'],
    ['Party screen and champ select fit 4:3 and 16:10 screens', '0.650'],
    ['MARKS LIKE CHILLS AND KEEP MOVING SHOW ABOVE THE NAME, NOT UNDER THE HEALTH BAR', '0.647'],
    ['THE ORCA\'S BITE GOES THROUGH EVERY SHIELD', '0.645'],
    ['BOTS GO BY THEIR HERO\'S NAME OVER THEIR HEADS AND IN THE DEATH RECAP', '0.638'],
    ['THE END SCREENS GO STRAIGHT BACK TO THE LOBBY', '0.631'],
    ['Settings gear on the title and party screens', '0.625'],
    ['ALT OPENS ABILITY DETAILS; SHIFT ONLY SLIDES', '0.621'],
    ['On Steam your name starts as your Steam name', '0.618'],
    ['THE ROADMAP LISTS ONLY WHAT IS STILL TO COME', '0.613'],
    ['ONLINE, ABILITY WARNINGS POINT WHERE THE CASTER AIMS', '0.612'],
    ['A click puts the death recap away; bots go by their hero\'s name on TAB', '0.611'],
    ['E IS USE; LONG TOOLTIPS WRAP; THE WIKI\'S HEROES PAGE SHOWS EVERY LINE', '0.610'],
    ['ONLINE, BOTS BACK UP EVERY PLAYER ON THEIR SIDE, NOT ONLY THE HOST', '0.608'],
    ['HEROES HOLD THEIR WEAPONS BY THE HILT, CLEAR OF THEIR FACES', '0.606'],
    ['WAVES: 3 MELEE, 3 RANGED, AND A SIEGE CATAPULT EVERY THIRD WAVE', '0.605'],
    ['A LOSS SAYS YOUR EAGLE WAS DRIVEN OFF; TAB AND THE MAP SHOW THE MATCH CLOCK', '0.602'],
    ['1V1 ON THE TITLE: MID LANE ALONE, FIRST BLOOD, 100 SOLDIERS OR FIRST TOWER WINS', '0.601'],
    ['ONLINE, EVERYONE IS WARNED WHEN THEIR EAGLE IS UNDER ATTACK', '0.600'],
    ['FIRST MATCH: A COACHED 5V5 VS EASY BOTS; RANKED AFTER 3 MATCHES', '0.594'],
    ['PRACTICE TOOL ON THE REAL MAP: WAVES, TOWERS, CAMPS; THE ARENA IS A BUTTON', '0.592'],
    ['A ZIPLINE CUT SHORT DROPS ITS RIDERS WHERE THEY ARE', '0.589'],
    ['SHOWN OUT OF A PARTY? TRYING ITS CODE AGAIN NO LONGER EMPTIES YOUR SCREEN', '0.588'],
    ['CHAMP SELECT: A BANNED HERO NO LONGER STANDS ON YOUR STAGE', '0.586'],
    ['KEYBOARD AND MOUSE ONLY: WASD OR LEAGUE-STYLE RIGHT-CLICK TO MOVE', '0.585'],
    ['HOST LEFT: THE LOBBY BUTTON SHOWS AT ONCE, NO REPLAY FIRST', '0.584'],
    ['SURRENDER WAITS FOR EVERY PERSON\'S VOTE BEFORE THE BOTS JOIN IN', '0.582'],
    ['THE JUNGLE HAS PINE WALLS, WITH GAPS TO SLIP THROUGH', '0.581'],
    ['ONLINE, OTHER PLAYERS\' DRAWN WEAPONS POINT WHERE THEY AIM', '0.580'],
    ['CHAMP SELECT: THE SEARCH EMPTIES WHEN PICKS START', '0.579'],
    ['RANKED ALONE: YOUR RATING SETS THE BOTS\' LEVEL', '0.577'],
    ['SQUARE MAP: SIDE LANES RUN THE EDGES TO ONE CORNER; THREE TOWERS A LANE', '0.576'],
    ['ONLINE, A JOINED PLAYER NO LONGER FREEZES AT THE END OF A MATCH', '0.574'],
    ['PRACTICE TOOL: CHANGE HERO FROM THE TOP OF THE BAR', '0.568'],
    ['ON STEAM, QUIT ON THE TITLE SCREEN CLOSES THE GAME', '0.567'],
    ['THE PRACTICE TOOL FIELD HAS A SHOP: SPEND ADD GOLD ON ITEMS', '0.566'],
    ['BOTH SIDES RESPAWN AND RECALL INSIDE THEIR ROOST RING', '0.565'],
    ['PRACTICE TOOL PARTY: REFRESH COOLDOWNS AND HEALTH ARE YOUR OWN', '0.564'],
    ['ON STEAM THE GAME OPENS FULLSCREEN; F11 OR ALT+ENTER FOR A WINDOW', '0.560'],
    ['ON STEAM, PARTIES THAT FIND MATCH MEET IN ONE CHAMP SELECT', '0.558'],
    ['A BOOK ON THE CHAMP SELECT SPLASH OPENS YOUR HERO\'S STORY', '0.557'],
    ['SPLASH ART FOR ARMATOS AND FORTIVA IN CHAMP SELECT, ONE PER SKIN', '0.553'],
    ['THE FIRST WAVES ROLL AT 1:00 IN ALL THREE LANES TOGETHER', '0.551'],
    ['BOTS PLAY THE ROLE THEY GOT IN CHAMP SELECT, AND ANY HERO PLAYS ANY ROLE', '0.548'],
    ['EVERY HERO\'S STORY IN THE WIKI: ALL EXILES OF THE EMPIRE OVER THE PASS', '0.543'],
    ['CAMP TIMERS ON THE MAP: ONLY FOR CLEARS YOUR TEAM SAW', '0.537'],
    ['TWO GOLD PUMPS BY THE SIDE LANES: STAND IN THE RING TO TAKE ONE, YOUR TEAM GETS ITS GOLD', '0.535'],
    ['TOWERS, BASE AND ZIPLINES LIFT THE FOG', '0.534'],
    ['NO MORE ROCKS, PICK, CHESTS, CARDS OR BACKPACK: THE AXE AND THE TREES STAY', '0.531'],
    ['NO MORE BUILDING: THE MAP\'S TOWERS AND BARRACKS ARE THE ONLY BUILDINGS', '0.525'],
    ['DEEP SNOW IS BRUSH: HIDE IN THE FROSTED REEDS', '0.514'],
    ['TWO CROSSBOW TOWERS ON EVERY LANE\'S ZIPLINE, AND IT ENDS AT ITS LAST ONE STANDING', '0.503'],
    ['BOTS TAKE A LANE EACH: MID, TOP AND BOT', '0.501'],
    ['THREE LANES: TOP, MID AND BOT, EACH WITH ITS OWN WAVES AND ZIPLINE', '0.499'],
    ['EACH SIDE HAS A HOME BASE, AND ITS EAGLE FLIES IN OVER ITS OWN CORNER', '0.492'],
    ['THE ORCA GLIDES ONTO THE HOLE AND TURNS TO FACE YOU BEFORE IT STRIKES', '0.477'],
    ['THE ORCA STALKS YOU UNDER A 3 2 1 COUNTDOWN, AND HUNTS AGAIN A SECOND AFTER IT EATS', '0.476'],
    ['NO BLOOD: HITS THROW UP WHITE SNOW', '0.475'],
    ['THE WAVES GO ROUND THE CISTERN, OVER STEPPING STONES', '0.474'],
    ['THE CISTERN STANDS AT THE MIDDLE, AND AN ORCA HUNTS UNDER ITS ICE', '0.473'],
    ['NO MORE REEDS ALONG THE LAKE SHORES', '0.457'],
    ['A ZIPLINE RIDER NO LONGER WOBBLES ON SCREEN', '0.455'],
    ['EACH BEAR GIVES ITS OWN BUFF: BLACK BUFF AND BROWN BUFF', '0.454'],
    ['THE EAGLE NO LONGER JITTERS IN FLIGHT', '0.453'],
    ['TWO DEER ROAM THE VALLEY, ONE EACH SIDE OF THE CREEK', '0.452'],
    ['THE CAMERA GLIDES SMOOTHLY ON FAST RIDES, ON ANY SCREEN', '0.451'],
    ['PERCH WEARS ONLY ITS BIG HEALTH BAR, NO NAME BANNER', '0.450'],
    ['RABBITS NO LONGER DROP BERRIES', '0.449'],
    ['THE CAMERA STARTS TWICE AS CLOSE, AND THE WHEEL STILL ZOOMS OUT', '0.447'],
    ['FROST PIKE AND RARE GOLD SUNFISH SWIM UNDER THE ICE', '0.444'],
    ['THE EAGLE RIDE OPENS ON YOU, WITH A GOLD JUMP WINDOW AND A REAL KEY', '0.440'],
    ['PERCH FLIES IN ITS NEW LOOK, TUCKING TO DIVE AND FLARING TO LAND', '0.434'],
    ['ROLL OVER A FISH IN THE CREEK TO CATCH IT', '0.433'],
    ['THE CREEK IS WIDER, WITH FISH SWIMMING DOWN IT', '0.428'],
    ['PERCH ROOSTS WITH ITS WINGS OPEN AND A SADDLE ON ITS BACK', '0.427'],
    ['PERCH\'S HEALTH BAR IS BIGGER AND SHOWS ITS NUMBER', '0.427'],
    ['THE ZIPLINE STARTS IN THE STUMPS BESIDE YOUR BIRD', '0.420'],
    ['ANYONE RIDES EITHER ZIPLINE, THE WAVES TOO; RIVALS WHO MEET ON ONE CRASH OFF IT', '0.442'],
    ['THE PRACTICE FIELD HAS A DEER RIDE THROUGH THE FOREST', '0.412'],
    ['A RIDDEN DEER GALLOPS FASTER', '0.412'],
    ['THE DEER RIDE TRAIL TWISTS: A HAIRPIN, A SPRINT AND A HOOK', '0.416'],
    ['A RIDDEN DEER\'S HEALTH IS A TAN ROW UNDER THE RIDER\'S BARS', '0.425'],
    ['BEARS WEAR A BEAR-SIZED FRAME AND START AT LEVEL 6', '0.409'],
    ['ANIMALS AND CAMPS KEEP UP WITH THE AVERAGE PLAYER LEVEL', '0.439'],
    ['THE BEARS ARE TWICE AS BIG', '0.408'],
    ['A DEER\'S RIDER SITS DOWN ON ITS BACK', '0.406'],
    ['THE DEER STANDS TWICE AS TALL', '0.404'],
    ['RIDE A DEER: E HOPS ON, ROLL LEAPS THE ROAD\'S TRUNK', '0.402'],
    ['SNOWDROPS GLOW: WARM LIGHT, TWINKLES AND MOTES, BRIGHT AT NIGHT', '0.401'],
    ['WARRENS DRAWN BY HAND: A DEEP SNOW CIRCLE, THREE RABBITS, THREE SNOWDROPS', '0.400'],
    ['BURROWS RIDE IN YOUR PACK: V OR A CLICK ON THE CELL DIGS ONE', '0.399'],
    ['RABBIT WARRENS: DAWN SNOWDROPS SHIELD YOUR SIDE, BURROWS DIG TUNNELS', '0.395'],
    ['SIX HOG HUTS HIDE IN THE BORDER WOODS, THREE CHESTS AROUND EACH', '0.287'],
    ['A CREEK THAT NEVER FREEZES SPLITS THE VALLEY, BRIDGED AT THE ROAD', '0.286'],
    ['THE WOLF DEN IS A ROCK MAW, AND THERE ARE SIX CAMPS', '0.285'],
    ['THE CREEK BENDS SO EACH SIDE OWNS ONE BIG CAMP, AND BOTH PAY THE SAME', '0.317'],
    ['A BROWN BEAR AND A BLACK BEAR HOLD THE TWO BIG CAMPS', '0.324'],
    ['A BEAR STANDS UP BEFORE IT SWIPES: STEP BACK', '0.328'],
    ['A BEAR\'S BAR STAYS CLEAR WHEN IT REARS UP', '0.387'],
    ['A BEAR ROARS WHEN YOU WAKE IT', '0.368'],
    ['NOTHING PUSHES A BEAR: IT SHOVES YOU ASIDE', '0.383'],
    ['BEARS WALK THE RIVERBANK AND FISH, NO MORE DENS', '0.382'],
    ['BEARS BITE AND SWIPE, AND ONLY STAND UP TO ROAR', '0.388'],
    ['BEARS HAVE TWICE THE HEALTH, RUN FASTER AND COMMIT TO EVERY BLOW', '0.393'],
    ['AN AWAKE BEAR OR WOLF GOES FOR WHOEVER IS NEAREST', '0.389'],
    ['ROCKS STAND IN A FEW MINING SPOTS, THE RAREST AT THE CORNERS', '0.315'],
    ['ROLL OVER THE CREEK FROM ITS BANK', '0.312'],
    ['A ROWBOAT LIES FROZEN IN THE ICE', '0.298'],
    ['NO MORE SLEDS, AND THE MIDDLE OF THE ROAD IS OPEN GROUND', '0.334'],
    ['A ROCK FILLS WITH COLOUR AS IT IS MINED', '0.314'],
    ['STAND BY A ROCK AND IT MINES ITSELF', '0.313'],
    ['ROCKS COME IN THREE KINDS, AND ALL OF THEM GIVE ORE', '0.296'],
    ['LAKES HAVE SHORES, REEDS AND CRACKS', '0.293'],
  ]],
  ['WEATHER AND SNOW', [
    ['PINES OPEN A WINDOW ROUND YOU, NO MORE BLACK OUTLINE', '0.405'],
    ['EVERY DAY HAS ITS OWN WEATHER, FROM CALM TO GROUND BLIZZARD', '0.289'],
    ['THE DAY HAS HOURS: A ROSE DAWN, A BRIGHT MIDDAY, A GOLD DUSK', '0.284'],
    ['DEEP DRIFTS SLOW ANYONE WADING THROUGH THEM', '0.294'],
    ['THE SNOW PACKS INTO PATHS WHERE PEOPLE WALK', '0.292'],
    ['GUSTS SHAKE SNOW OFF THE PINES', '0.290'],
    ['THE FOREST IS SOFTER AND OFF THE GRID', '0.283'],
    ['EVERYTHING CASTS A SHADOW FROM ONE SUN', '0.279'],
  ]],
  ['FIGHTING AND TRADE', [
    ['AUTO ATTACK: STANDING STILL, YOUR HERO HITS THE NEXT FOE IN REACH WHEN THE LAST ONE FALLS', '0.999.4'],
    ['NO SUMMONER SPELLS: A HERO IS ITS FOUR ABILITIES AND ITS ITEMS', '0.961'],
    ['A NEW HERO, FOSSOR THE DIGGER: PLANTS HIS FEET AND TAKES LESS FROM EVERY HIT', '0.940'],
    ['FOSSOR GOES UNDER THE SNOW, HEAPS A WALL OF SNOW AND BREAKS THE GROUND UNDER A FIGHT', '0.940'],
    ['A NEW HERO, PORTITOR THE CARRIER: LIFTS AN ALLY ONTO ITS BACK, THEIR HANDS STILL FREE', '0.940'],
    ['PORTITOR LOBS SUPPLY CRATES THAT SHIELD YOUR SIDE AND RUNS ACROSS THE MAP TO CARRY A FRIEND HOME', '0.940'],
    ['A SOLDIER WEARS ONE THIN HEALTH LINE, NOT A FULL PLATE', '0.926'],
    ['AURA\'S STAR-GLASS AND BELLA\'S EXILE\'S BLADE SKIN, RENAMED', '0.705'],
    ['THE ANNOUNCER CALLS FIRST STRIKE, NOT FIRST BLOOD', '0.701'],
    ['AN ICON BESIDE THE HEALTH BAR SHOWS WHAT IS HOLDING A BODY', '0.699'],
    ['A NEW HERO, ARCUS THE FLETCHER: A LONGBOW QUICK ON THE STRING', '0.698'],
    ['ARCUS\'S ARROWS STAY IN THE SNOW: WALK OVER THEM TO SHOOT FASTER', '0.698'],
    ['ARCUS CALLS HIS ARROWS BACK AND RAINS A FULL QUIVER ON A FAR SPOT', '0.698'],
    ['A NEW HERO, CLIVUS THE GUIDE: VAULT OVER PINES, ROCKS AND THE CREEK', '0.696'],
    ['CLIVUS ROPES A RIVAL AND STAKES A RING THEY CANNOT CROSS', '0.696'],
    ['FALCO WEARS THE HUNTSMAN\'S GREEN HAT AND CAPE', '0.679'],
    ['SAGITTA\'S SHIELD STOPS SHOTS ONLY FROM THE FRONT', '0.649'],
    ['A NEW HERO, SAGITTA THE BOLT-THROWER: THE LONGEST REACH OF ANY MARKSMAN', '0.646'],
    ['SAGITTA PINS RIVALS TO TREES AND PLANTS A SHIELD THAT STOPS SHOTS', '0.646'],
    ['RIVALS CAN CUT FALCO\'S HAWK DOWN', '0.641'],
    ['A NEW HERO, LIGNUM THE FELLER: STEP OUT OF THE WOODS AND STRIKE HARD', '0.644'],
    ['LIGNUM FELLS A PINE ACROSS A FIGHT: A WALL FOR A FEW SECONDS', '0.644'],
    ['A NEW HERO, MARIS THE ICE DIVER: A HARPOON THAT ROOTS AND REELS HER IN', '0.639'],
    ['MARIS SWIMS OPEN WATER AND BURSTS UP THROUGH THE SNOW', '0.639'],
    ['A NEW HERO, FALCO THE KESTREL: HIS HAWK MARKS, HE DROPS FROM THE SKY ON THE MARK', '0.636'],
    ['FALCO\'S HAWK SEES FOR YOUR SIDE WHILE IT IS OUT', '0.636'],
    ['A NEW HERO, VELOX THE SKATER: A MARKSMAN WHO THROWS WHILE SHE SKATES', '0.632'],
    ['VELOX LAYS A STRIP OF ICE: SHE FLIES ON IT, RIVALS SKID', '0.632'],
    ['A NEW HERO, FABER THE TINKER: SMALL MACHINES SHOOT FOR HIM, A TRAP HOLDS A HERO', '0.622'],
    ['FABER\'S OLD ENGINE WALKS WHERE HE POINTS AND SLAMS THE GROUND', '0.622'],
    ['A NEW HERO, NIX THE SNOWBLIND: HIDDEN IN HER OWN SNOW CLOUD, FASTER AT NIGHT', '0.616'],
    ['NIX\'S ICE SHARD FLIES BACK TO HER; CATCH IT TO THROW AGAIN SOONER', '0.616'],
    ['A NEW HERO, VARRO THE WOLF-KEPT: THE FIRST JUNGLER', '0.609'],
    ['VARRO CALLS THREE WOLVES OUT OF THE PINES TO HUNT ONE RIVAL', '0.609'],
    ['A NEW HERO, RUPES THE AVALANCHE: A ROLL THAT GROWS', '0.599'],
    ['RUPES\'S FIRST SKIN, ICE CELLAR, ON THE SKINS SCREEN', '0.599'],
    ['A NEW HERO, HIEMS THE LONG WINTER: EVERY HIT CHILLS, THE THIRD FREEZES', '0.596'],
    ['HIEMS\'S FIRST SKIN, FIRST FROST, ON THE SKINS SCREEN', '0.596'],
    ['A NEW HERO, BUCINA THE HORN: SPEED AND NERVE FOR HER SIDE', '0.615'],
    ['BUCINA\'S CALL SHAKES THE PINES: RIVALS UNDER THEM ARE STUNNED', '0.615'],
    ['ALLIES IN LUCERNA\'S LAMPLIGHT SEE FURTHER AT NIGHT', '0.591'],
    ['A NEW HERO, LUCERNA THE LANTERN: THE ONLY PULL IN THE GAME', '0.587'],
    ['LUCERNA\'S THROWN LANTERN CARRIES AN ALLY BACK TO HER', '0.587'],
    ['FINISHING BLOW AND LEG SWEEP: THE WARRIOR\'S KEYS, RENAMED', '0.575'],
    ['A NEW HERO, SALVIA THE MENDER: THE FIRST HEALER', '0.570'],
    ['SALVIA\'S HEALS SPEED ALLIES UP AND TAKE OFF THEIR SLOWS', '0.570'],
    ['IGNIA\'S PASSIVE IS NOW SPREADING FLAME', '0.556'],
    ['A NEW HERO, AURA THE NORTHERN LIGHT: THE LONGEST REACH IN THE GAME, LONGER AT NIGHT', '0.555'],
    ['AURA\'S LIGHT REVEALS EVERY RIVAL IT TOUCHES, EVEN IN THE WOODS', '0.555'],
    ['A NEW HERO, IGNIA THE FIREMAGE: HER FIRE SPREADS RIVAL TO RIVAL, SNOW PUTS IT OUT', '0.552'],
    ['IGNIA\'S FIRST SKIN, WANDERER, ON THE SKINS SCREEN', '0.552'],
    ['HEROES RUNNING LEFT OR RIGHT KEEP THEIR FULL SIZE', '0.552'],
    ['CHAMP SELECT SHOWS EACH NAMED HERO\'S OWN FACE', '0.552'],
    ['A LEAGUE SHOP: 54 ITEMS, BOOTS, TIERS THAT BUILD INTO EACH OTHER, TABS FROM TANK TO MAGE', '0.545'],
    ['A FIRST FINISHED ITEM AT ABOUT 5:00 AGAIN, WITH THE ONE-MINUTE WAVES', '0.559'],
    ['GOLD ON THE NEW SCALE: A FIRST FINISHED ITEM AT ABOUT 5:00', '0.545'],
    ['HEALTH POTIONS AT THE SHOP; CREEK FISH AND BERRY BUSHES HEAL WHERE THEY STAND', '0.538'],
    ['SOLDIERS ARE THE FARM: ONE PINE IN FOUR HOLDS 2 GOLD, THE REST NOTHING', '0.524'],
    ['A DEATH RECAP: WHO HIT YOU, WITH WHAT, HOW HARD', '0.521'],
    ['PINGS REPLACE FLAGS: TAP FOR GO HERE, HOLD FOR ATTACK, ON MY WAY, DANGER OR DEFEND', '0.519'],
    ['AN ANNOUNCER CALLS FIRST BLOOD, MULTI-KILLS, SHUTDOWNS, ACES, TOWERS AND BEARS; A KILL FEED SITS UNDER THE MINIMAP', '0.516'],
    ['ABILITY RANKS GROW DAMAGE AND EFFECT, ULTIMATES RANK AT 6, 11 AND 16, AND THE TOOLTIP SHOWS EVERY RANK', '0.515'],
    ['HEROES LEVEL TO 18', '0.515'],
    ['EVERY HERO HAS ITS OWN BASIC ATTACK; ONE BOTTOM BAR HOLDS ABILITIES, SIX ITEMS AND GOLD', '0.509'],
    ['A NEW HERO, BELLA THE IMPERIAL GENERAL: FIND ONE WEAKNESS AND SPEND IT FIRST', '0.522'],
    ['BELLA\'S FIRST SKIN, TRAITOR\'S BLADE, ON THE SKINS SCREEN', '0.522'],
    ['A NEW HERO, FORTIVA THE UNBROKEN: THE LONGER SHE FIGHTS, THE HARDER SHE IS TO STOP', '0.511'],
    ['FORTIVA\'S FIRST SKIN, CHAINBREAKER, ON THE SKINS SCREEN', '0.511'],
    ['A NEW HERO, ARMATOS THE LAST STANDARD: HE HOLDS THE LINE AND PLANTS HIS STANDARD', '0.504'],
    ['ARMATOS\'S FIRST SKIN, IRON OATH, ON THE SKINS SCREEN', '0.504'],
    ['GEAR IS GONE: ITEMS CARRY EVERY STAT, AND G SHOWS YOUR SIX ITEMS', '0.500'],
    ['ARROWS AND DAMAGE NUMBERS IN THE FOG ARE HIDDEN, AND ONLINE YOU ARE SENT ONLY WHAT YOUR SIDE SEES', '0.496'],
    ['YOUR SIX ITEM SLOTS SIT BESIDE YOUR WEAPON, TOP-LEFT', '0.495'],
    ['NO MORE TOOLS OR BITS IN THE SNOW: YOUR WEAPON IS YOUR CLASS\'S, AND A CHEST GIVES A FREE PART', '0.495'],
    ['THE WIKI HAS AN ITEMS PAGE, AND BOTS GO HOME TO SHOP', '0.495'],
    ['THE LAST HIT ON A RIVAL SOLDIER PAYS 16 GOLD AND A COIN; MISS IT AND NOBODY GETS IT', '0.494'],
    ['WOLF DENS SHOW THEIR RESPAWN CLOCK ON THE DEN AND BOTH MAPS, AND THE SCOREBOARD COUNTS FARM', '0.494'],
    ['SEVEN HERO STATS BESIDE YOUR PORTRAIT, HOVER ONE TO SEE WHERE IT COMES FROM', '0.493'],
    ['XP IS ITS OWN NUMBER: STAND NEAR WHEN RIVALS FALL TO LEVEL; THE WOODS PAY GOLD ONLY', '0.491'],
    ['ASSISTS PAY A SHARE OF THE KILL, AND THE SCOREBOARD SHOWS K/D/A', '0.490'],
    ['A STREAK PUTS A GOLD BOUNTY OVER YOUR NAME; ENDING IT IS A SHUTDOWN', '0.490'],
    ['A PLAYER WHO KEEPS DYING IS WORTH LESS GOLD', '0.490'],
    ['H RECALLS YOU HOME, AND THE RING ROUND YOUR BIRD HEALS YOU', '0.488'],
    ['THE SHOP SELLS ITEMS: CHEAP PARTS BUILD INTO FINISHED ITEMS, SIX SLOTS EACH', '0.487'],
    ['EVERY ITEM IS ALWAYS ON SALE, AND FISH AND BERRIES HAVE ONE FIXED PRICE', '0.487'],
    ['BOTS BUY ITEMS TOO, EACH CLASS ITS OWN BUILD', '0.487'],
    ['FOG OF WAR: YOU SEE ROUND YOUR SIDE, STONE BLOCKS SIGHT, THE WOODS HIDE, BOTS PLAY BY IT', '0.486'],
    ['A WAVE IS THREE SOLDIERS', '0.465'],
    ['THE GENERATOR IS A BIG GOLD PUMP THAT NODS AS IT PAYS', '0.423'],
    ['A GOLD PUMP PAYS 12, 24 OR 42 GOLD A MINUTE BY TIER', '0.423'],
    ['SCOUTS RUN WITH THEIR WHOLE BODY, AND THE ROLL TUCKS INTO A BALL', '0.397'],
    ['A CROWD SPREADS OUT INSTEAD OF STANDING IN ONE PILE', '0.372'],
    ['BODIES NO LONGER BLINK BETWEEN FACINGS IN A FIGHT', '0.377'],
    ['TURRETS SLING ROCKS OVER YOUR WALLS, AND EACH TIER THROWS FURTHER AND TRUER', '0.364'],
    ['EVERY GOLD PUMP OR BOT BAY YOU OWN MAKES THE NEXT ONE DEARER', '0.363'],
    ['YOUR BOTS ANSWER YOUR FLAGS OUT LOUD: ON IT, GUARDING', '0.358'],
    ['A NEW EASY LEVEL, AND BOTS THAT AIM AND MISS LIKE PEOPLE', '0.354'],
    ['BOTS PLAY AS A TEAM: SCOUTS, STALKERS, GUARDS, HELP CALLS AND BEAR HUNTS', '0.347'],
    ['A BOT THAT DOWNS YOU TWICE COMES LOOKING FOR YOU', '0.355'],
    ['YOUR BOTS CALL OUT WHAT THEY SEE, WITH AN ICON AND A PING', '0.345'],
    ['YOUR BOTS ANSWER YOUR FLAG ONE AT A TIME, AND BUILD ONLY WHAT STILL PAYS', '0.366'],
    ['BOTS MEET A PUSH AT HOME, THEN COUNTER', '0.367'],
    ['BOTS HOLD A SWORD SWING UNTIL YOU ARE IN REACH', '0.373'],
    ['RESPAWNS GROW WITH LEVEL: 5 S AT LEVEL 1, 50 S AT LEVEL 12', '0.371'],
    ['BOTS WALL OFF AN OPEN BASE, LEAVING ONE GATE ON THE ROAD', '0.386'],
    ['BOT GUARDS BUILD WALLS THAT ALWAYS LEAVE A GAP', '0.381'],
    ['BOT GUARDS BUILD TURRETS AND SCOUT INSTEAD OF STANDING', '0.379'],
    ['A GATE IN YOUR WALL THAT ONLY YOUR SIDE WALKS THROUGH', '0.327'],
    ['A BODY FREEZES AND SHATTERS OR BLOWS AWAY ON THE WIND WHEN IT GOES DOWN', '0.321'],
    ['THE STALL OPENS FROM ANY SIDE', '0.319'],
    ['EVERY MODIFIER SHAPES EVERY SHOT, AND A HEAVY LOAD ONLY DRAWS SLOWER', '0.318'],
    ['THE MERCHANT PITCHES A STALL, AND THE SHOP OPENS THERE', '0.305'],
    ['THE MERCHANT WORKS AT HOME AND RAISES BARRACKS', '0.302'],
    ['HEALTH BARS ARE CUT INTO EVEN SEGMENTS', '0.299'],
    ['HEALTH BARS STAY CRISP AT NIGHT AND NEVER HIDE BEHIND A TREE', '0.370'],
    ['DAMAGE ADDS UP IN ONE NUMBER BESIDE THE BAR, IN THE BAR\'S COLOUR', '0.376'],
    ['A FALLEN PLAYER\'S DAMAGE FLOATS UP AND FADES', '0.380'],
    ['THE PIERCING SHOT FLIES TWICE AS FAR', '0.273'],
  ]],
  ['MENUS AND CONTROLS', [
    ['CONTROLS: click to move is the default, right click walks and attacks; WASD on the CONTROLS page', '0.999.4'],
    ['LADDER: every RANKED player on Steam by rating; any row opens their profile', '0.998'],
    ['ZOOM: all the way out fills the screen on every display, and none sees farther than 1080p', '0.984'],
    ['BOTS keep to their role for the first 6 minutes, then roam', '0.964'],
    ['3V3: three a side, bots fill empty seats; roles TOP, JUNGLE, BOT', '0.962'],
    ['HOME: profile, history, party, heroes, items, friends and ladder on one page', '0.958'],
    ['FIRST MATCH: shows the goal, walks you to your lane, starters and roles in the pick', '0.952'],
    ['MOUSE: moves at your desktop\'s own speed, the cursor no longer trails your hand', '0.951'],
    ['STEAM FRIENDS JOIN YOU FROM ANY MENU, AND A LEADER WHO TAKES AN INVITE BRINGS THE WHOLE PARTY', '0.955'],
    ['VIDEO: FULLSCREEN or WINDOWED, and UI SIZE; settings and keys follow you on Steam Cloud', '0.950'],
    ['A FOUNDER\'S GOLD FEATHER AND A RANKED SHIELD, FLINT TO CRYSTAL, ON PROFILES AND PARTY SEATS', '0.945'],
    ['YOUR PROFILE SHOWS YOUR MOST PLAYED HERO WHOLE, WEAPON IN HAND, IN THE SKIN YOU WEAR', '0.946'],
    ['A PROFILE WITH YOUR PICTURE, NAME, MATCH HISTORY, RANKED LADDER AND MOST PLAYED HEROES', '0.943'],
    ['CLICK A NAME IN A PARTY OR ON THE END SCREEN TO OPEN THAT PLAYER\'S PROFILE', '0.943'],
    ['CHAMP SELECT SHOWS YOUR HERO\'S OWN MODEL, WEAPON IN HAND, TURNING ON THE RING', '0.652'],
    ['CHAMP SELECT LIKE LEAGUE: ROLES, ROLE FILTERS, SEARCH, SPLASH AND SKINS AFTER LOCK IN', '0.546'],
    ['TEAM CHAT IN CHAMP SELECT: ENTER TO TALK, SPACE TO LOCK IN', '0.546'],
    ['THE PARTY LEADER SETS THE BOTS\' LEVEL AT THE TOP OF THE PARTY SCREEN', '0.546'],
    ['PARTY SCREEN LIKE LEAGUE\'S: BIG PORTRAITS IN A ROW, ONE FIND MATCH BUTTON, A SOCIAL COLUMN WITH YOUR FRIENDS', '0.542'],
    ['STEAM FRIENDS BESIDE YOUR PARTY: JOIN THEIRS, INVITE THEM, ADD PEOPLE YOU PLAYED WITH', '0.541'],
    ['JOINING ON STEAM BY CODE OR INVITE NO LONGER FREEZES ON A BLUE SCREEN', '0.540'],
    ['THE TOP BAR SHOWS ALL TEN HEROES\' FACES, YOU FIRST', '0.536'],
    ['HERO DRAFT: BANS FROM FIVE HEROES ON, THEN EVERYONE PICKS AT ONCE, BLIND, NO REPEATS ON A TEAM', '0.517'],
    ['A KITCHEN TAB OPENS THE WEBSITE WHERE YOU WATCH THE GAME GET MADE', '0.510'],
    ['FIND MATCH PUTS ANOTHER PARTY AGAINST YOU, BOTS ONLY IF NOBODY IS LOOKING', '0.497'],
    ['THE PARTY LEADER SWITCHES MODES WITH A CLICK ON THE MODE NAME', '0.497'],
    ['THE PRACTICE TOOL WITH YOUR PARTY: START, THEN FRIENDS JOIN BY CODE ANY TIME', '0.489'],
    ['NO SAVED MATCHES: EVERY MATCH IS PLAYED START TO FINISH', '0.485'],
    ['QUICKPLAY, RANKED, PRACTICE TOOL: A PARTY WITH FRIENDS, FIND MATCH, PICK YOUR HERO', '0.484'],
    ['SURRENDER AFTER 15 MINUTES: START THE VOTE FROM ESC, VOTE YES OR NO UNDER THE CLOCK', '0.483'],
    ['ONE PROFILE, YOUR NAME AND STATS; PICK A HERO EACH MATCH ON THE LOBBY', '0.482'],
    ['PARTY CHAT, STEAM INVITES, A TASKBAR FLASH ON JOIN', '0.472'],
    ['THE PATCH NOTES SIT BETWEEN THE WIKI AND A ROADMAP OF WHAT COMES NEXT', '0.470'],
    ['ONLINE, YOUR WALK ANSWERS AT ONCE AND THE HOST\'S MENU NEVER FREEZES THE MATCH', '0.467'],
    ['THE MAP AND MINIMAP ARE GRAPHITE AND FLAT; POINT AT A CAMP FOR ITS NAME', '0.459'],
    ['THE FOUR WAR EAGLES WEAR PERCH\'S NEW LOOK', '0.446'],
    ['A SIZE SLIDER FOR EACH HUD PART, HALF TO DOUBLE IN 5% STEPS', '0.436'],
    ['POINT AT THE FISH WELL TO PICK WHICH FISH YOU EAT', '0.433'],
    ['POST-GAME STATS: A COLUMN PER PLAYER, FOLDING GROUPS, BEST STREAK AND MULTI-KILLS', '0.430'],
    ['POST-GAME NAMES UNDER EVERY FACE', '0.431'],
    ['POST-GAME GRAPHS: ANY STAT AS A BAR PER PLAYER WITH ITS NUMBER', '0.432'],
    ['THE BROWSER TAB SHOWS THE SOFTFALL S', '0.429'],
    ['THE BOTTOM BAR: PORTRAIT WITH XP ROUND ITS EDGE, HEALTH AND STAMINA BARS', '0.426'],
    ['CARDS OPEN THE MOMENT YOU PICK THEM UP, SO C IS FREE', '0.426'],
    ['THE TOP BAR IS SLIM: CLOCK OVER SCORE, A DOWNED PLAYER\'S SECONDS', '0.422'],
    ['THE HUD IS QUIET GRAPHITE; THE TOP BAR SHOWS THE OTHER NINE', '0.421'],
    ['PRACTICE TOOL: A CHEAT BAR, AND THREE MEDAL ROUNDS ON THE BELL', '0.411'],
    ['WATCH TWO LADDER BOTS PLAY, AT UP TO 8X SPEED', '0.375'],
    ['THE END SCREENS TELL THE MATCH IN THREE LINES: WHO HUNTED YOU, WHO HELD THE BIRD', '0.352'],
    ['EARN COINS EVERY MATCH AND SPEND THEM ON SKINS', '0.329'],
    ['FIVE ARMOURED WAR EAGLES TO FLY YOUR SIDE IN', '0.330'],
    ['YOUR WAR EAGLE LANDS TOO, AND EVERY EAGLE\'S SHADOW BEATS WITH ITS WINGS', '0.332'],
    ['THE EAGLES FLY STRAIGHT AND LEVEL AND PASS FAR APART', '0.335'],
    ['THE IRON HERO: A ROBOT SKIN YOU WEAR INTO A MATCH', '0.331'],
    ['HOLD T FOR A WHEEL OF PIECES, DRAG WALLS, REPAIR WITH E', '0.327'],
    ['THE EAGLE RIDE GLIDES, NAMES EVERY RIDER AND SHOWS THE JUMP KEY', '0.325'],
    ['YOUR DEATH REPLAYS AT FULL SPEED, AND THE WHEEL ZOOMS WHILE YOU WAIT', '0.321'],
    ['THE HUD READS ON BRIGHT SNOW: A DARK OUTLINE AND A BRIGHT EDGE', '0.318'],
    ['THE TOP BAR KEEPS SCORE: KILLS, THE CLOCK, EVERYONE\'S HEALTH', '0.316'],
    ['THE PATCH NOTES RUN NEWEST FIRST AND SHOW CONCEPT ART', '0.391'],
    ['THE PATCH NOTES FILL THE SCREEN AND FOLD', '0.303'],
    ['A MOUSE SCHEME FOR ONE HAND', '0.291'],
    ['A CLEANER, SOLID SETTINGS MENU WITH SWITCHES', '0.322'],
    ['A COLOUR BLIND DROPDOWN ON THE VIDEO PAGE, NAMED BY TYPE', '0.320'],
    ['A HUD SIZE SLIDER THAT ONLY STOPS ON CRISP SIZES', '0.320'],
    ['TEAM COLOURS FOR COLOUR-BLIND EYES', '0.288'],
    ['CLASS SELECT IS A LOBBY WITH BOTH TEAMS ON SCREEN', '0.275'],
    ['YOUR STAT SHEET FLIES IN WHEN A NUMBER MOVES', '0.272'],
    ['THE END SCREENS HAVE EMOTES, AND A LOBBY SHOWS EVERY RECORD', '0.270'],
  ]],
  ['SOUND AND SPEED', [
    ['THE GAME AND EVERY NEW MATCH LOAD ABOUT A QUARTER FASTER', '0.931'],
    ['FRAMES DRAW ABOUT TWICE AS FAST WHERE FELLED STUMPS STAND', '0.928'],
    ['A FILE THAT FAILS TO DOWNLOAD RELOADS THE PAGE INSTEAD OF CRASHING THE FIRST WAVE', '0.923'],
    ['NO MORE LAG SPIKES IN FIGHTS AND UNDER TREES', '0.732'],
    ['THE WEB BUILD STOPS RETRYING A MISSING MULTIPLAYER SERVER', '0.715'],
    ['NEW MUSIC, AND EVERY SOUND LEVELLED BY LOUDNESS', '0.278'],
    ['AN FPS CAP, AND A QUARTER OF EACH FRAME BACK', '0.271'],
    ['THE STEAM BUILD CARRIES ONLY WHAT THE GAME PLAYS', '0.276'],
    ['THE WEB BUILD OPENS TWO TO THREE TIMES FASTER', '0.396'],
    ['EACH FRAME DRAWS ABOUT A THIRD FASTER ON SLOWER PCS', '0.463'],
    ['EACH GAME STEP TAKES ABOUT 60% LESS TIME', '0.466'],
    ['A HIDDEN OR MINIMISED GAME NO LONGER DRAWS', '0.468'],
    ['THE EAGLES USE A QUARTER OF THE MEMORY', '0.469'],
  ]],
];
const DIGEST_FROM = '0.268'; // the oldest patch the digest covers, printed beside HIGHLIGHTS
const NOTES_W_MAX = 440;
const NOTES_PIC_MAX = 3; // the most a note's picture is scaled up
// the pictures notes show, by name (js/baked/notesart.js): {w, h, img}
const NOTES_PICS = {};
for (const [k, a] of Object.entries(window.NOTES_ART || {})) { const img = new Image(); img.src = a.src; NOTES_PICS[k] = { w: a.w, h: a.h, img }; }
// the groups, patches first: {id, name, items: [{text, v, pic}], digest}
const NOTES_GROUPS = (() => {
  const out = [];
  let g = null;
  for (const [v, text, pic] of PATCH_NOTES) {
    const tenth = v.slice(0, v.length - 1); // '0.387' -> '0.38'
    if (!g || g.tenth !== tenth) { g = { id: 'p:' + tenth, tenth, items: [] }; out.push(g); }
    g.items.push({ text, v, pic: NOTES_PICS[pic] || null });
  }
  for (const x of out) x.name = x.items.length > 1 ? x.items[x.items.length - 1].v + ' - ' + x.items[0].v : x.items[0].v;
  for (const [name, items] of PATCH_DIGEST) out.push({ id: 'd:' + name, name, digest: true, items: items.map(([text, v]) => ({ text, v })) });
  return out;
})();
// the roadmap's sections the same way: {id, name, items: [{text, done}], road}
const ROAD_GROUPS = ROADMAP.map(([name, items]) => ({ id: 'r:' + name, name, road: true, items: items.map(([done, text]) => ({ text, done: !!done })) }));
const notesOpen = new Set([NOTES_GROUPS[0].id, ...ROAD_GROUPS.map((g) => g.id)]); // the newest patches and every section start open
let notesScroll = 0, notesWrapW = 0;
const notesWrapped = new Map(); // item -> its lines, at notesWrapW
function notesGroups() { return state.menu.notesTab ? ROAD_GROUPS : NOTES_GROUPS; }
// everything the screen positions, in VIEW px: the column, the window, and
// each row with the y it draws at before the scroll
function notesLayout() {
  const cx = Math.round(VIEW_W / 2);
  const w = Math.min(NOTES_W_MAX, VIEW_W - 40), x = cx - (w >> 1);
  const winY = NOTES_TOP + 30, winH = VIEW_H - 22 - winY;
  const textW = w - 60;
  if (textW !== notesWrapW) { notesWrapW = textW; notesWrapped.clear(); }
  const groups = notesGroups(), road = !!state.menu.notesTab;
  const rows = [];
  let y = 0;
  const cap = (text, right) => { rows.push({ kind: 'cap', text, right, y, h: 9 }); y += 16; };
  if (!road) cap('EVERY PATCH', '');
  groups.forEach((g, gi) => {
    if (g.digest && gi && !groups[gi - 1].digest) { y += 8; cap('HIGHLIGHTS', DIGEST_FROM + ' - ' + PATCH_NOTES[0][0]); }
    rows.push({ kind: 'group', g, gi, y, h: 7 }); y += 12;
    if (!notesOpen.has(g.id)) return;
    for (const it of g.items) {
      let lines = notesWrapped.get(it);
      if (!lines) { lines = wrapText(it.text, textW); notesWrapped.set(it, lines); }
      // a picture sits under its text, scaled up by whole pixels to fit the text's width
      const ps = it.pic ? Math.max(1, Math.min(NOTES_PIC_MAX, Math.floor(textW / it.pic.w))) : 0;
      const ph = it.pic ? 4 + it.pic.h * ps : 0;
      rows.push({ kind: 'item', it, lines, ps, digest: g.digest, road: g.road, y, h: lines.length * 8 - 1 + ph }); y += lines.length * 8 + 3 + ph;
    }
    y += 4;
  });
  const maxScroll = Math.max(0, y - winH);
  notesScroll = Math.max(0, Math.min(maxScroll, notesScroll));
  const rail = { x: x + w + 6, y: winY, w: 2, h: winH };
  const th = Math.max(8, Math.round(rail.h * winH / Math.max(winH, y)));
  const thumb = { x: rail.x, y: rail.y + Math.round((rail.h - th) * (maxScroll ? notesScroll / maxScroll : 0)), w: 2, h: th };
  return { cx, x, w, winY, winH, rows, maxScroll, rail, thumb };
}
// what is under (mx, my): a tab, a group's header, the rail, or nothing
function notesHit(mx, my) {
  const tab = pageTabHit(mx, my);
  if (tab >= 0) return { kind: 'tab', i: tab };
  const L = notesLayout();
  if (L.maxScroll && mx >= L.rail.x - 3 && mx < L.rail.x + L.rail.w + 3 && my >= L.winY && my < L.winY + L.winH) return { kind: 'rail', y: my };
  if (my < L.winY || my >= L.winY + L.winH || mx < L.x || mx >= L.x + L.w) return null;
  for (const row of L.rows) {
    if (row.kind !== 'group') continue;
    const ry = L.winY + row.y - notesScroll;
    if (my >= ry - 2 && my < ry + 11) return { kind: 'group', gi: row.gi };
  }
  return null;
}
// the PATCH_TXT tag always opens on PATCH NOTES
function beginNotes() {
  const m = state.menu;
  m.screen = 'notes'; m.notesTab = 0; m.notesSel = 0; m.keyNav = false;
  notesScroll = 0;
  SFX.place();
}
function leaveNotes() { state.menu.screen = 'menu'; SFX.pickup(); }
function notesScrollBy(d) { notesScroll += d; notesLayout(); }
function notesToggle(gi) {
  const g = notesGroups()[gi];
  if (notesOpen.has(g.id)) { notesOpen.delete(g.id); SFX.pickup(); } else { notesOpen.add(g.id); SFX.place(); }
}
// the keys walk the groups: the pick lights, the window follows it, Enter
// folds it; left and right walk the tabs
function notesKey(k) {
  const m = state.menu;
  if (k === 'escape' || k === 'backspace') { leaveNotes(); return; }
  if (moveDir(k) === 'left') { if (!m.notesTab) m.wikiTab = WIKI_PAGES.length - 1; openPageTab(pageTabOpen() - 1); return; }
  if (moveDir(k) === 'right') { openPageTab(Math.min(PAGE_LINK_TAB - 1, pageTabOpen() + 1)); return; } // the keys never leave the game
  const d = moveDir(k) === 'up' ? -1 : moveDir(k) === 'down' ? 1 : 0;
  if (d) {
    if (m.keyNav) m.notesSel = Math.max(0, Math.min(notesGroups().length - 1, m.notesSel + d));
    m.keyNav = true;
    const L = notesLayout(), row = L.rows.find((r) => r.kind === 'group' && r.gi === m.notesSel);
    if (row.y - notesScroll < 20) notesScroll = row.y - 20;
    else if (row.y - notesScroll > L.winH - 40) notesScroll = row.y - L.winH + 40;
    notesLayout();
  } else if (k === 'enter' || k === ' ') { m.keyNav = true; notesToggle(m.notesSel); }
}
function notesClick() {
  const m = state.menu;
  if (m.notesT < 1) return;
  const h = notesHit(mouse.x, mouse.y);
  if (!h) return;
  if (h.kind === 'tab') openPageTab(h.i);
  else if (h.kind === 'group') { m.notesSel = h.gi; notesToggle(h.gi); }
  else if (h.kind === 'rail') { const L = notesLayout(); notesScrollBy(h.y < L.thumb.y ? -L.winH : h.y >= L.thumb.y + L.thumb.h ? L.winH : 0); }
}
// a chevron: right when folded, down when open, 5 px across
function drawNotesChevron(x, y, open, col) {
  ctx.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    if (open) ctx.fillRect(x + i, y + 1 + i, 5 - i * 2, 1);
    else ctx.fillRect(x + 1 + i, y + i, 1, 5 - i * 2);
  }
}
// a roadmap line's box, 5 px: an open ring to do, solid gold done
function drawRoadBox(x, y, done) {
  ctx.fillStyle = done ? '#c89a3c' : '#7a8bb8';
  if (done) { ctx.fillRect(x, y, 5, 5); return; }
  ctx.fillRect(x, y, 5, 1); ctx.fillRect(x, y + 4, 5, 1); ctx.fillRect(x, y + 1, 1, 3); ctx.fillRect(x + 4, y + 1, 1, 3);
}
// the tabs over it are drawPageTabs, called once for both screens
function renderNotes(now, a) {
  const m = state.menu, L = notesLayout();
  const lift = Math.round((1 - a) * 20);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(6,10,24,0.86)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const hit = m.notesT >= 1 && mouse.inside && !m.keyNav ? notesHit(mouse.x, mouse.y) : null;
  // only whole rows: one cut through its letters at the window's edge reads as a glitch
  const right = L.x + L.w;
  for (const row of L.rows) {
    const y = L.winY + row.y - notesScroll + lift;
    if (y < L.winY || y + row.h > L.winY + L.winH) continue;
    if (row.kind === 'cap') {
      drawPixelTextShadow(ctx, row.text, L.x, y, TIP_LABEL, '#0a0e23');
      if (row.right) drawPixelTextShadow(ctx, row.right, right - pixelTextWidth(row.right), y, TIP_LABEL, '#0a0e23');
      ctx.fillStyle = '#2c3a68'; ctx.fillRect(L.x, y + 8, L.w, 1);
    } else if (row.kind === 'group') {
      const g = row.g, open = notesOpen.has(g.id);
      const hot = (hit && hit.kind === 'group' && hit.gi === row.gi) || (m.keyNav && m.notesSel === row.gi);
      const col = hot ? '#ffd95c' : open ? '#f4f7ff' : '#9fb6d8';
      drawNotesChevron(L.x + (hot ? 1 : 0), y, open, col);
      drawPixelTextShadow(ctx, g.name, L.x + 10, y, col, '#0a0e23');
      if (g.road) { // a section's count, done over all, dim on the right
        const n = g.items.filter((it) => it.done).length + ' / ' + g.items.length;
        drawPixelTextShadow(ctx, n, right - pixelTextWidth(n), y, '#5a6690', '#0a0e23');
      }
    } else {
      // a digest line: the text indented, its patch dim on the right; a
      // roadmap line: its box where the digest's dot is; a patch: its
      // number in gold where the digest's text starts
      const it = row.it;
      if (row.road) {
        drawRoadBox(L.x + 10, y + 1, it.done);
        row.lines.forEach((l, i) => drawPixelTextShadow(ctx, l, L.x + 20, y + i * 8, it.done ? '#5a6690' : '#cfe0ff', '#0a0e23'));
      } else if (row.digest) {
        ctx.fillStyle = '#5a6690'; ctx.fillRect(L.x + 11, y + 2, 1, 1);
        row.lines.forEach((l, i) => drawPixelTextShadow(ctx, l, L.x + 16, y + i * 8, '#cfe0ff', '#0a0e23'));
        drawPixelTextShadow(ctx, it.v, right - pixelTextWidth(it.v), y, '#5a6690', '#0a0e23');
      } else {
        drawPixelTextShadow(ctx, it.v, L.x + 10, y, '#c89a3c', '#0a0e23');
        row.lines.forEach((l, i) => drawPixelTextShadow(ctx, l, L.x + 36, y + i * 8, '#9fb6d8', '#0a0e23'));
        if (it.pic && it.pic.img.complete) {
          ctx.save(); ctx.imageSmoothingEnabled = false;
          ctx.drawImage(it.pic.img, L.x + 36, y + row.lines.length * 8 + 3, it.pic.w * row.ps, it.pic.h * row.ps);
          ctx.restore();
        }
      }
    }
  }
  if (L.maxScroll) { // a hairline rail and a gold thumb, no nubs
    ctx.fillStyle = '#1c2750'; ctx.fillRect(L.rail.x, L.rail.y, L.rail.w, L.rail.h);
    ctx.fillStyle = '#c89a3c'; ctx.fillRect(L.thumb.x, L.thumb.y, L.thumb.w, L.thumb.h);
  }
  drawBackHint(ctx, VIEW_W / 2, VIEW_H - 13);
  ctx.globalAlpha = 1;
}
