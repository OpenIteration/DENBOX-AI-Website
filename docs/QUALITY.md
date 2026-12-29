# Quality targets

Five targets. Each has a command that fails when it is missed. "Now" was measured on 23 December 2026, targets 3 to 5 again on 28 December 2026 with the 3D world on the home page.

| Target | How it is checked | Now |
| --- | --- | --- |
| **1. True for the released app.** Every statement about the app names a place in the source of the tagged release. Every bold label in the instructions is in the app | `node tools/claims.mjs <app folder> <folder of the Windows app>`, `node tools/labels.mjs <app folder>` | 55 statements, 6 pages of instructions, no mismatch |
| **2. No doubtful download.** A download button appears only for a reviewed file whose name, size and checksum agree. Unreleased work changes neither a download nor a statement. If the data of a reviewed release no longer matches, the build stops | `node --test test/releases.test.mjs test/site.test.mjs test/versions.test.mjs`, `node tools/check.mjs` | All pass |
| **3. Usable by everyone.** No finding of axe (WCAG 2.2 AA rules) on any page, in light and dark. Every page fits 320 px. Everything can be reached with the Tab key in the order of the page, under a visible ring. Nothing is cut off at 200% and 400% zoom or with letters twice as large. A new result is announced once. On touch screens every link and button that stands alone is at least 44 px high. Every text can be read without scripts. White words over the 3D world have at least 4.5 to 1 against the picture that is really behind them | `node test/world.mjs`, `node test/browser.mjs`, `node test/audit.mjs`, `node test/layouts.mjs`, `node test/large.mjs` | No finding in Chrome and WebKit |
| **4. Light and still.** On the size of a phone, with a slowed processor and network, the first view of every page takes at most 100 kB, its largest part is there within 2.5 seconds, and nothing moves (layout shift at most 0.01, also while scrolling to the end). Film, sound, the unfolding and the 3D view on the tour load only after a click. The 3D world loads after the first view, and the page stays complete without it. The living mascot loads only when somebody wakes him; everything that loads after the first view of a page takes at most 700 kB. His sounds load only after a press. The first view of the home page stays below 250 kB, uncompressed, on large screens too | `node test/weight.mjs`, `node test/browser.mjs`, `node --test test/weight.test.mjs` | 22 to 92 kB, 1.3 to 2.3 seconds, no movement |
| **5. Private.** No request to another website, no cookies, nothing typed is sent. Nothing is stored except one word, whether the sound of the home page is on | `node tools/check.mjs` refuses scripts that could send or store something. `node test/browser.mjs` watches the requests of every page | None found |

**How weight is measured.** Chrome on a Mac with an M4 Max, a window of 390 by 844 points with three dots each, the processor slowed to a quarter, the network of a slow 4G line (562 ms for each request, 1.5 Mbit/s), text compressed as on GitHub Pages, nothing in the cache, the middle of five runs. This is not a real phone. The figures are good for comparing two versions of a page with each other.

A page whose script shows a part of it, such as the calculator, names the script as `early` in `data/site.json`. The browser then waits for it and draws the page once. It waits for the small script of the 3D example too: without that, headless Chrome often left out the fade from the page before. Firefox and older versions of Safari don't know this: there the part appears a moment later and pushes the text below it down.

What these checks can't tell: whether a sentence is easy to understand, how a screen reader sounds, and how the website behaves in Safari itself and on real phones. A person has to try that. The workflow on GitHub runs the Node tests, the build, `tools/check.mjs`, `tools/crawl.mjs` and `test/journey.mjs` for every pull request, the last one in Chromium, WebKit, Firefox and Edge, and `test/browser.mjs` in Firefox and Edge without the rules of axe. The Firefox there is the build of the test tool on Linux, not the one on a visitor's computer. The other browser tests and the figures about weight come from a developer's Mac only.

**The 3D world.** `test/world.mjs` opens the home page in Chrome and WebKit on a desktop, a laptop, a phone and a phone on its side. It looks at every part, waits ten seconds without touching anything and compares pictures, scrolls slowly, fast, halfway and back, uses mouse, keys and touch, turns the sound on and off, takes the drawing away, and reads the contrast of every word. On 28 December 2026 Chrome on a Mac with an M4 Max drew 60 pictures a second at 1728 by 817 points with two dots each, and at 390 by 844 with three, at rest and while scrolling. That is not a real phone. On a slower device the world draws fewer dots.

## The mascot at thumbnail size

The mascot has to be recognized by his outline alone: a cube, and three unequal fins that sweep to one side.

**The choice of the fins.** Two versions of the same body were compared as black shapes, 32 pixels wide: three unequal fins to one side (chosen), and three equal fins in a symmetrical star. The lower the match with its own mirror image, the clearer the direction.

| Version | Same as its mirror image, front | Three-quarter view |
| --- | --- | --- |
| Fins to one side | 75% | 65% |
| Star | 83% | 75% |

The star also read as a pair of antennae, and its thin fins lost their tips.

**The icons.** The icon of the app shows him in 3D on a graphite tile. The website uses it in the tab of the browser (32 px), when somebody puts the website on the home screen of an iPhone or iPad (180 px, without see-through corners, because iOS cuts them itself), and beside the download. Beside the name at the top of each page stands the flat drawing: at 28 px its outline is clearer than the picture in 3D. `test/browser.mjs` draws `assets/icon.svg` at small sizes, keeps only the outline and counts the separate shapes above the cube.

| Size | Separate fins | |
| --- | --- | --- |
| 32 px | 3 | Tested |
| 24 px | 3 | Tested |
| 16 px | 2 | The two right fins run together. Cube, eye and direction remain. Not good enough to stand alone, so the name stands beside the icon wherever the website shows it |

The test also takes away one fin at a time and has to notice it.

**Keep it so.** No wheel, no tracks, no antenna, no hazard stripes, no second eye. These would make him look like robots that exist already.

**Compared with other characters.** On 23 December 2026 the project compared him with well-known robots from games and films, from descriptions and pictures on public pages. The owner chose this look afterwards. Small screen robots were not compared one by one, and nobody outside the project was asked.

**The name.** Denbo was looked up on the same day in the App Store, PyPI, npm, on GitHub and on the web, but in no trademark register. The App Store, PyPI and npm had nothing of that name. On GitHub a few small projects have it.

Both are our own look around, not legal advice.

**Not measured:** whether people who see the small icon recognize him, and whether the icon says "hovering". The gap below the cube is visible in the large drawings only.
