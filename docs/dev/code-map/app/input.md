# js/app/input.js

| Looking for | Start at | Banner |
| --- | --- | --- |
| the physical key -> game key name translation (e.code, AZERTY-proof), and what a key prints on screen (the layout map) | `CODE_KEY`, `keyName`, `KEY_LABEL`, `keyLabel`, `kbLayout` | `keys and binds` |
| the rebindable actions, their defaults per scheme, the two bind maps and the live one, how anything asks for a key | `KEY_ACTIONS`/`KEY_ACT` (`key` / `ck`), `SCHEMES`, `schemeKey`/`schemeActs`, `settings.binds`/`settings.bindsClick`/`binds()`, `mendBinds`, `keyIs`/`keyHeld`/`keyBound`, `moveDir`, `keyCap`/`keyCapShort`, `keyReserved` | `keys and binds` |
| a cap listening for its key, the swap on a conflict, the reset | `state.rebind`, `rebindStart`, `rebindKey`, `setBind`, `resetBinds`, `bindsDefault`, `rebindLive` | `keys and binds` |
| the raw state | `keys`, `mouse` | `input` |
| the one hit test every screen's hover and click use: a point on a rect grown by a pad, and the pointer on one | `ptInRect`, `overRect` | `input` |
| what a key does, what a button does - the four entry points every press goes through, and the mouse's side buttons pressed as keys (`'Mouse4'`, `'Mouse5'`) | `keyPress`/`keyRelease`, `pointerMove`, `pointerPress`/`pointerRelease`, `sideButton` | `input` |
| the camera's keys and buttons: `camLock` (Y) and `camCentre` (F) in play and through a respawn wait, a left press on the minimap, the window-wide pointer the edge pan reads (`mouse.rawX`/`rawY`/`inWin`) | `keyPress`, `pointerPress`/`pointerRelease` (the modes themselves: `camera modes`, js/app/canvas.js) | `input` |
| the ping wheel several presses open (`openPingWheel`: the spot under the pointer, or the map's or chart's) | `openPingWheel` | `input` |
| the zoom wheel, the listeners | the `pageListen` block (attached at boot, js/sim/core.js), `wheelZoom` (in play, and dead while watching somebody) | `input` |
| folding keys and mouse into the local player's struct | `sampleHumanInput` | `input` |
| the left button in both schemes, League's attack order: which rival a press names, the lock and chase it lays, the WASD scheme's step (the newest order wins: keys down at the press stand aside; a walk key pressed after it keeps the mark, drops the chase) ; AUTO ATTACK with no mark or order (both schemes) | `ATK_PICK_R`, `atkPick`, `atkPress`, `wasdHeld`/`wasdGate` (`ck.gate`), `atkWalkTo`, `wasdStep`, `ckIdle` (`ck.auto`; the pick: `atkIdle`, js/sim/attack.js) (the sim's side: `attackStep`, js/sim/attack.js; the rings and range circle: `drawClickMarks`, js/draw/marks.js) | `attack order` |
| the CLICK scheme: its state and constants, the right press and its release, the armed left press, what an order does per step (the walk, the chase and lock, a use), who an attack-move takes | `ck`, `CK_*`, `ckOn`/`ckClear`/`ckOrder`, `ckPoint`, `merchUnder`, `ckRightPress`/`ckRightRelease`, `ckArmedPress`, `ckSees`, `ckAcquire`, `ckUse`, `ckStep` (the rings: `drawClickMarks`, js/draw/marks.js; the armed reticle: `cursorInfo`, render.js; the scheme's listing and the navbar cell that picks it: `KEY_ROWS`, js/ui/panels.js) | `click to move` |
