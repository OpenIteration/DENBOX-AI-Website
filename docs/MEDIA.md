# Places for film, loop, sound, 3D and pictures of the app

`data/media.json` fills the places. The files go into `assets/media/`. Today `loop` and `figure` are filled. An empty place leaves nothing on a page: no words, no element, no script and no permission in the page's own rules.

| Place | Page | Files | Limit |
| --- | --- | --- | --- |
| `film` | Home, after the three tasks | `.mp4` (H.264, AAC), if wanted also `.webm`; `.webp` poster; `.vtt` captions; `.md` transcript | 15 MB for the film, 300 kB for the poster |
| `loop` | Home, over the first picture. Only in the version with the mascot | `.mp4` (H.264), if wanted also `.webm`, for the light and the dark page, each large and small, all without a sound track | 3 MB each |
| `sound` | Home, next to "Watch Denbo unfold". Only in the version with the mascot | `.m4a` | 120 kB |
| `figure` | Tour, at each of the three chapters. Only in the version with the mascot | `.glb` | 1.5 MB, 60,000 triangles |
| `screenshots.models` | Models | `.webp`, light, if wanted also dark | 300 kB each |
| `screenshots.answer` | Tour, chapter 2 | the same | |
| `screenshots.approval` | Tour, chapter 3 | the same | |

## An entry

```json
"film": { "title": "Which page moved the deadline?", "text": "One or two sentences.", "seconds": 45, "version": "v0.16.3",
  "width": 1920, "height": 1080, "video": ["film.mp4", "film.webm"], "poster": "film-poster.webp",
  "captions": "film-en.vtt", "transcript": "film.md", "tone": true },
"loop": { "seconds": 8,
  "large": { "width": 1600, "height": 1200, "light": ["mascot-hover-light-1600.webm", "mascot-hover-light-1600.mp4"], "dark": ["mascot-hover-dark-1600.webm", "mascot-hover-dark-1600.mp4"] },
  "small": { "width": 800, "height": 600, "light": ["mascot-hover-light-800.webm", "mascot-hover-light-800.mp4"], "dark": ["mascot-hover-dark-800.webm", "mascot-hover-dark-800.mp4"] } },
"figure": { "file": "mascot.glb" },
"sound": { "file": "unfold.m4a", "describes": "Three clicks and a low tone" },
"screenshots": { "answer": { "light": "answer-light.webp", "dark": "answer-dark.webp", "width": 1600, "height": 1000,
  "alt": "What can be seen", "caption": "What it shows", "version": "v0.16.3" } }
```

The build stops if a file is missing, too large, of another kind, or carries notes about its origin. It also stops if a film or a screenshot shows another version than the one the website describes.

- **Screenshots are real recordings of the app.** Drawings and boards of the film don't belong here. A made-up project in the picture is right, private data is not.
- **Does it show the mascot?** Then it also goes into the list in `design/ARTWORK-LICENSE.md`. Every other file is named in `test/artwork.test.mjs`. Until one of the two is done, that test fails.
- **The transcript** says what is seen and heard, and every word on the screen. Only plain text and simple formatting. It must be enough for somebody who never plays the film.
- **The loop** lies exactly over the first picture of the home page. So it has the same cut, 4 to 3, its first frame is that still picture, and its ground has the color of the page (`--stage`), one file for the light page and one for the dark one. Phones get the small ones. The last frame leads into the first without repeating it. The browser takes the first file of a list that it can play, so the smaller one comes first. The build reads the size of the picture from the MP4 and refuses a file with a sound track. The files carry the color label sRGB. With the usual label for films, BT.709, Chrome and WebKit show the ground up to 6 steps lighter than the page, and it stands there as a faint box. `test/loop.mjs` compares the two, so don't convert the files without looking at that.
- **The sound** runs along with the motion: 0.5 seconds folding, 0.35 seconds rest, 0.9 seconds unfolding.

## How it behaves

- Nothing plays or loads by itself. Only the poster and the captions come with the page.
- The loop starts when somebody presses "Watch Denbo hover", and only then does it repeat. "Pause" and "Continue" stand in the same place. Pressing the button while it loads calls it off. It ends on the still picture when it is out of sight, when the page turns light or dark, with Reduce Motion, and when somebody starts the unfolding. Coming back starts nothing.
- The film starts without sound and with captions. The sound of the unfolding is off until somebody turns it on, and off again on the next visit, because nothing is stored.
- If the film doesn't load, its transcript stands there instead. If the sound doesn't load, its button goes away and the motion still works. If the loop doesn't load, the still picture stays and its button says so.
- Without scripts the film has the browser's own controls. With Reduce Motion the simple view begins, see below.

## The mascot in 3D

A chapter of the tour shows a drawing of the mascot with one fin in full color. If `figure` is filled, a button "Show in 3D" stands beside it. It opens a stage below the line of the chapter: 420 px high, at most 60 % of the window, as wide as the text. The drawing and the button stay where they are, only the text below makes room. He stands on the floor, unfolds once, rises, and then stands still. "Back to the drawing" closes the stage.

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
| Cube, folded | Second picture on the home page | Slider at the left end |
| Unfolding | "Watch Denbo unfold" on the home page | Plays once after the button, or by the slider |
| Hovering, unfolded | First picture on the home page, drawings of the tour | Slider at the right end |

## Trying it

`test/media/` has a made-up set: a test pattern of three seconds, a loop of one second, a tone, two pictures and a box with three fins (`make-figure.mjs` writes it).

```sh
node tools/stage.mjs --media test/media --out build/fixture
node tools/check.mjs build/fixture --media test/media
WEB_TOOLS=/path/to/tools node test/places.mjs       # Chrome and WebKit, made-up files
WEB_TOOLS=/path/to/tools node test/figure.mjs       # Chrome and WebKit, the real model
WEB_TOOLS=/path/to/tools node test/loop.mjs         # Chrome and WebKit, the loop. --media <folder> tries other files
```

The normal check refuses a website with these files, so they can't be published by mistake.

## All together

`assets/motion.mjs` holds what the parts have in common. Each part joins there.

- **One pause for everything.** While the mascot moves, his button says "Pause", then "Continue". It stops and continues the motion, its sound, the loop and the film. The pause of the film does the same.
- **One motion in the picture.** The unfolding and the loop share the first picture. Whichever is started last has it, the other one ends.
- **Another tab.** Drawing, sound, loop and film stop. Coming back starts nothing; "Continue" or the controls of the film do.
- **Out of sight.** The motion ends on the still picture and its sound stops. The film plays on, so that its text can be read meanwhile.
- **The simple view** begins with Reduce Motion or when the browser says that data should be saved. Then there is no player, no 3D button and no motion. The still pictures, every chapter of the tour and the text of the film are there. "Show the film", with its size, brings the player for whoever wants it. It still doesn't start by itself.

Safari and Firefox don't tell websites that somebody wants to save data. There, only Reduce Motion begins the simple view.
