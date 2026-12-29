# Places for film, living mascot, sound, 3D and pictures of the app

`data/media.json` fills the places. The files go into `assets/media/`. Today `alive` and `figure` are filled. An empty place leaves nothing on a page: no words, no element, no script and no permission in the page's own rules.

| Place | Page | Files | Limit |
| --- | --- | --- | --- |
| `film` | Home, after the three tasks | `.mp4` (H.264, AAC), if wanted also `.webm`; `.webp` poster; `.vtt` captions; `.md` transcript | 15 MB for the film, 300 kB for the poster |
| `alive` | The robot’s page, over his picture; on the home page the same model is his head, and the page works out the rest of his body itself. Only in the version with the mascot | His model `.glb` in `assets/media/`, his module `denbo.mjs` with its own scripts and his sentences `lines.mjs` in `assets/`; if wanted his sounds `.m4a` with `sounds.mjs` | 700 kB for everything of him, as it travels; 125 kB for the sounds |
| `sound` | The robot’s page, next to "Watch Denbo unfold". Only in the version with the mascot | `.m4a` | 120 kB |
| `figure` | Tour, at each of the three chapters. Only in the version with the mascot | `.glb` | 1.5 MB, 60,000 triangles |
| `screenshots.models` | Models | `.webp`, light, if wanted also dark | 300 kB each |
| `screenshots.answer` | Tour, chapter 2 | the same | |
| `screenshots.approval` | Tour, chapter 3 | the same | |

## An entry

```json
"film": { "title": "Which page moved the deadline?", "text": "One or two sentences.", "seconds": 45, "version": "v0.16.3",
  "width": 1920, "height": 1080, "video": ["film.mp4", "film.webm"], "poster": "film-poster.webp",
  "captions": "film-en.vtt", "transcript": "film.md", "tone": true },
"alive": { "file": "mascot-alive.glb", "scripts": ["denbo.mjs", "lines.mjs", "mind.mjs", "model.mjs", "view.mjs"], "sounds": "mascot-sounds.m4a" },
"figure": { "file": "mascot.glb" },
"sound": { "file": "unfold.m4a", "describes": "Three clicks and a low tone" },
"screenshots": { "answer": { "light": "answer-light.webp", "dark": "answer-dark.webp", "width": 1600, "height": 1000,
  "alt": "What can be seen", "caption": "What it shows", "version": "v0.16.3" } }
```

The build stops if a file is missing, too large, of another kind, or carries notes about its origin. It also stops if a film or a screenshot shows another version than the one the website describes.

- **Screenshots are real recordings of the app.** Drawings and boards of the film don't belong here. A made-up project in the picture is right, private data is not.
- **Does it show the mascot?** Then it also goes into the list in `design/ARTWORK-LICENSE.md`. Every other file is named in `test/artwork.test.mjs`. Until one of the two is done, that test fails.
- **The transcript** says what is seen and heard, and every word on the screen. Only plain text and simple formatting. It must be enough for somebody who never plays the film.
- **The living mascot** stands exactly over the first picture of the home page. The camera in `living.mjs` is the one of the rendered picture, so he takes its place without a jump. `lines.mjs` is only `export const lines = [...]`. Each sentence has at most 60 characters: two rows in his bubble.
- **The sound** runs along with the motion: 0.5 seconds folding, 0.35 seconds rest, 0.9 seconds unfolding.

## How it behaves

- Nothing starts by itself, the living mascot neither. Everything waits for a press. Only the poster and the captions come with the page.
- The living mascot starts when somebody presses "Wake Denbo", and moves while at least half of his picture is in view. Before the press none of his files is loaded. He never comes with Reduce Motion, when data should be saved, or without WebGL 2. The still picture is there from the first moment and stays if he can't come. He fades in over it in 0.3 seconds and only then begins to move.
- He follows the pointer, notices clicks, scrolling and keys, and says something when nobody does anything. `assets/living.mjs` tells him that a key was pressed, never which one. The space bar scrolls the page as always and he hops; only after a click on him, with the pointer still there, it is for him alone.
- On a weak device the still picture stays: with less than 4 GB of memory or fewer than 4 processor cores, as far as the browser says so. And after his first 3 seconds the page counts: if he drew less than 15 pictures a second, he goes and the still picture comes back.
- "Sounds on" stands beside the other buttons, if `alive` names a file with sounds. They are loaded by that press and never before. Only what a person causes makes a sound.
- After the press the same button says "Pause", and "Stop talking" stands beside it. Pause holds him and draws nothing more. Both last until the page is left, because nothing is stored.
- His sentences have a place of their own, two rows high and higher with larger letters, where neither text nor buttons are. They are hidden from screen readers, like the drawing, because a sentence that comes by itself would interrupt people who listen to the page. The picture keeps its description.
- "Watch Denbo unfold" lets him do it himself while he moves. If he is paused or not there, the rendered pictures play as before.
- He rests when he is out of sight or the tab is in the background, and goes on afterwards unless somebody paused him. If the browser takes his drawing away meanwhile, the still picture is there at once, and he comes back when somebody looks. After the fifth time the still picture stays.
- The film starts without sound and with captions. The sound of the unfolding is off until somebody turns it on, and off again on the next visit, because nothing is stored.
- If the film doesn't load, its transcript stands there instead. If the sound doesn't load, its button goes away and the motion still works. If the living mascot doesn't load, the still picture stays and his buttons go.
- Without scripts the film has the browser's own controls. With Reduce Motion the simple view begins, see below.

**The living mascot today.** His module comes from the app, byte for byte: `denbo.mjs`, `lines.mjs`, `mind.mjs`, `model.mjs`, `view.mjs` and `sounds.mjs`. `test/lines.test.mjs` checks his sentences by the rules of this website. What travels, scripts compressed: his scripts 30 kB, his model 512 kB (175 kB if the host compresses it, as GitHub Pages does), and after the press on "Sounds on" another 125 kB. Measured on 23 December 2026 on a Mac with an M4 Max in Chrome: the first view of the page he stood on was 59 kB and its largest part was there after 1.5 seconds on a slow 4G line. Today’s figures are in `docs/QUALITY.md`. While he moves, the page's main thread is busy 1 to 2 % of the time, 4 % with the processor slowed to a quarter, and 0 % while he is paused. The work of the graphics chip is not in these numbers, and no real phone was measured.

When he hops on a wide window, the tips of his fins fade out for a moment at the upper edge of the picture. More room above would not help: at 1440 px they would reach 72 px up, over the menu, and the header is only 61 px high.

## The mascot in 3D

The chapters of the tour show the mascot unfolding in three still drawings: a closed cube, half open with all three fins partly out, and hovering as he looks when he waits for an approval. Where fins show, the one of the chapter is in full color. They are made at build time from the two drawings in `design/` (`pointing()` in `tools/lib/design.mjs`), need no script and don't move. If `figure` is filled, a button "Show in 3D" stands beside it. It opens a stage below the line of the chapter: 420 px high, at most 60 % of the window, as wide as the text. The drawing and the button stay where they are, only the text below makes room. He stands on the floor, unfolds once, rises, and then stands still. "Back to the drawing" closes the stage.

Two sliders move him, "Fold and unfold" and "Turn", both also with the arrow keys. He can be turned by hand too, all the way round. He stops when the hand stops. A finger that goes up or down on him scrolls the page as everywhere else.

The drawing comes first and comes back whenever something is missing. There is no button without scripts, without WebGL 2 or with Reduce Motion. The model is loaded when somebody presses the button, never before, and the button says "Loading…" until the first picture is there. If the model doesn't load, the drawing stays and the button says so. If the graphics chip drops the view, the stage closes. Chapter, address, focus and the links to the other chapters never change. Only one stage is open at a time.

**Light and camera** come from the website, not from the file: one key light from the upper left, a weak light from above and below, and a soft shadow on the floor, all worked out in `assets/figure.mjs` without pictures. The camera is as near as it can be without cutting him off at any angle or moment, `test/media.test.mjs` works that out for every point of the model. The picture is sharp on screens with two or three dots per point, but never has more than 1.6 million dots, so that a phone stays smooth.

`assets/figure.mjs` draws, `assets/glb.mjs` reads the file and does the arithmetic. Both are written for this website, together about 24 kB, under its MIT License. **No library is used**, so there is no foreign license to name. Both files are published only when the place is filled, and only then may the tour load something with a script, and only from this website.

What the model file needs:

- GLB 2.0 with triangles, normals, an index and plain colors (base color and emission). No pictures, no compression, nothing outside the file.
- One movement, from folded at the start to unfolded at the end. Blender may split it into one per part.
- A flat (orthographic) camera straight from the front that shows the same square as the drawing: 96 by 96 units of the drawing, 7.7 units for 10 mm of the model. It says where the front is.
- No holes: he can be seen from behind. His upright axis goes through the middle of the file, because he is turned about it.
- Three parts with `fin-a`, `fin-b` and `fin-c` in their names, from left to right. The other two turn pale at a chapter.

Glass is drawn as a solid surface, so leave a pane in front of the eye out. The build reads the file with the same code as the browser and refuses what it can't show.

**The model today** is `assets/media/mascot.glb`: 610 kB, 17,902 triangles. `test/figure.mjs` tries it in Chrome and WebKit. Measured on 23 December 2026 on a Mac with an M4 Max: the first picture after about 4 seconds on a slow 4G line with a quarter of the processor, and about 2.6 MB more memory for the page in Chrome, which hardly grows when the view is opened 20 times. A picture takes 1 to 2 ms of work with a quarter of the processor. The memory of the graphics chip was not measured. Neither were real phones, Safari itself and Firefox.

| State | Still picture | 3D |
| --- | --- | --- |
| Cube, folded | Second picture on the home page, first chapter of the tour | Slider at the left end |
| Unfolding | "Watch Denbo unfold" on the home page | Plays once after the button, or by the slider |
| Hovering, unfolded | First picture on the home page, third chapter of the tour | Slider at the right end |

## Trying it

`test/media/` has a made-up set: a test pattern of three seconds, a stand-in for the living mascot that keeps a list of what the page asks of him, a tone, two pictures and a box with three fins (`make-figure.mjs` writes it).

```sh
node tools/stage.mjs --media test/media --out build/fixture
node tools/check.mjs build/fixture --media test/media
WEB_TOOLS=/path/to/tools node test/places.mjs       # Chrome and WebKit, made-up files
WEB_TOOLS=/path/to/tools node test/figure.mjs       # Chrome and WebKit, the real model
WEB_TOOLS=/path/to/tools node test/alive.mjs        # Chrome and WebKit, the living mascot. --media test/media takes the stand-in
WEB_TOOLS=/path/to/tools node test/large.mjs        # the same browsers, narrow screens with letters up to twice as large: picture, words and buttons keep apart. Needs a staged site
```

The normal check refuses a website with these files, so they can't be published by mistake.

## All together

`assets/motion.mjs` holds what the parts have in common. Each part joins there.

- **One pause for everything.** While the mascot moves, his button says "Pause", then "Continue". It stops and continues the motion, its sound, the living mascot and the film. The pause of the film does the same.
- **One motion in the picture.** The rendered unfolding and the living mascot share the first picture. While the pictures play he is away, afterwards he comes back.
- **Another tab.** Drawing, sound and film stop. Coming back starts nothing; "Continue" or the controls of the film do. Only the living mascot goes on by himself.
- **Out of sight.** The motion ends on the still picture and its sound stops. The film plays on, so that its text can be read meanwhile.
- **The simple view** begins with Reduce Motion or when the browser says that data should be saved. Then there is no player, no 3D button and no motion. The still pictures, every chapter of the tour and the text of the film are there. "Show the film", with its size, brings the player for whoever wants it. It still doesn't start by itself.

Safari and Firefox don't tell websites that somebody wants to save data. For them, and for anybody, the home page has a button **Still pictures only**. It begins the simple view on that page and adds `?still` to its address, so that a reload or a bookmark of that address keeps it, and then nothing of the living mascot is loaded at all. **Allow movement** takes it back. Nothing is stored, so the header's link home and a new visit start without it. Pressed after the page has loaded, it can't take back what had already arrived.
