# Clay Studio

Draw and animate clay creatures (index.html); edit clay scenes (playground/).
Built from https://github.com/fournarin/claymation v1.5.0, commit b53a567, MIT licence.

## Plan record
- Owner asked: a design studio in the clay folder, from the claymation repo.
- Change: its site build, trimmed to the drawing studio and the playground.
- Before/after: no studio before; after, draw -> Keep and the playground load with no errors in Chromium, desktop and phone size (software graphics, not a real device).

## Plan record 2
- Owner asked: "I want a save, edit, undo, redo to be standard functionality".
- Change: Save / My saves (edit, rename, delete) / Undo / Redo in the drawing studio and playground. Undo now rebuilds from snapshots. Saves stay in that browser only.
- Before/after: undo only, nothing saved; after, undo/redo/clear/save/reopen/rename pass in Chromium at desktop and phone size (software graphics, not a real device).

## Plan record 3
- Owner asked: how to keep saves as a library and create scenes from it.
- Change: "Add to scene" in My saves (drawing studio). The combined scene saves as a new item; up to 7 creatures.
- Before/after: a save could only be reopened; after, saves can be combined (checked in Chromium, desktop and phone size, software graphics).

## Plan record 4
- Owner asked: describe what you want in a modal and have it drawn.
- Change: "Type it" (or Enter). A Venice model plans the lines, using the key already saved on this site or one typed once. Playground now asks before running code from a link, because that code could read saved keys.
- Before/after: hand drawing only; after, described creatures appear (checked with a stand-in Venice reply; not yet with the real service).

## Plan record 5
- Owner reported: Type it drawings are terrible (prompt: three kittens playing together).
- Cause: an AI was placing every line itself; shapes came out lumpy and whiskers as thick rolls.
- Change: AI and key removed. Hand-designed characters and poses (draw/toys.js), picked from the words; thin clay lines for whiskers. Covers cats, dogs, bunnies, bears, birds, frogs, balls.
- Graveyard: AI freehand drawing (draw/describe.js), do not bring back.
- Before/after: checked by screenshot in Chromium (software graphics, not a real device). Replaces the Venice notes in record 4.

## Plan record 6
- Owner asked: add koala, polar bear, panda and teddy bears.
- Change: four characters, plus grey, brown and white clay for them (not in the colour row). Also fixed: films now keep whiskers thin.
