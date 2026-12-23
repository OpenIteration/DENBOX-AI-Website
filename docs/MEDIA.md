# Places for a film and pictures of the app

`data/media.json` fills the places. The files go into `assets/media/`. All places are empty today, and an empty place leaves nothing on a page: no words, no element, no script and no permission in the page's own rules.

| Place | Page | Files | Limit |
| --- | --- | --- | --- |
| `film` | Home, after the three tasks | `.mp4` (H.264, AAC), if wanted also `.webm`; `.webp` poster; `.vtt` captions; `.md` transcript | 15 MB for the film, 300 kB for the poster |
| `screenshots.models` | Models | `.webp`, light, if wanted also dark | 300 kB each |
| `screenshots.answer` | Tour, chapter 2 | the same | |
| `screenshots.approval` | Tour, chapter 3 | the same | |

## An entry

```json
"film": { "title": "Which page moved the deadline?", "text": "One or two sentences.", "seconds": 45, "version": "v0.16.3",
  "width": 1920, "height": 1080, "video": ["film.mp4", "film.webm"], "poster": "film-poster.webp",
  "captions": "film-en.vtt", "transcript": "film.md", "tone": true },
"screenshots": { "answer": { "light": "answer-light.webp", "dark": "answer-dark.webp", "width": 1600, "height": 1000,
  "alt": "What can be seen", "caption": "What it shows", "version": "v0.16.3" } }
```

The build stops if a file is missing, too large, of another kind, or carries notes about its origin. It also stops if a film or a screenshot shows another version than the one the website describes.

- **Screenshots are real recordings of the app.** Drawings and boards of the film don't belong here. A made-up project in the picture is right, private data is not.
- **The transcript** says what is seen and heard, and every word on the screen. Only plain text and simple formatting. It must be enough for somebody who never plays the film.

## How it behaves

- Nothing plays or loads by itself. Only the poster and the captions come with the page.
- The film starts without sound and with captions.
- If the film doesn't load, its transcript stands there instead.
- Without scripts the film has the browser's own controls. With Reduce Motion the simple view begins, see below.

## Trying it

`test/media/` has a made-up set: a test pattern of three seconds with a tone, its poster and captions, and two pictures.

```sh
node tools/stage.mjs --media test/media --out build/fixture
node tools/check.mjs build/fixture --media test/media
WEB_TOOLS=/path/to/tools node test/places.mjs       # Chrome and WebKit
```

The normal check refuses a website with these files, so they can't be published by mistake.

## Another tab, and the simple view

`assets/motion.mjs` holds what everything that plays has in common. A second film or a moving picture would join there too, so that one pause stops them all.

- **Another tab.** The film stops. Coming back starts nothing; the controls of the film do.
- **Out of sight.** The film plays on, so that its text can be read meanwhile.
- **The simple view** begins with Reduce Motion or when the browser says that data should be saved. Then there is no player. The still pictures and the text of the film are there. "Show the film", with its size, brings the player for whoever wants it. It still doesn't start by itself.

Safari and Firefox don't tell websites that somebody wants to save data. There, only Reduce Motion begins the simple view.
