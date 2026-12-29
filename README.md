# DENBOX AI website

The static website of [DENBOX AI](https://github.com/OpenIteration/DENBOX-AI), a private AI workspace for Apple Silicon, and of its early preview [for Windows](https://github.com/OpenIteration/DENBOX-AI-for-Windows).

**Status: published at [openiteration.github.io/DENBOX-AI-Website](https://openiteration.github.io/DENBOX-AI-Website/) since 23 December 2026.** A merged change is not on the website until somebody publishes it, see [Publishing](#publishing).

Markdown and JSON in this repository become plain HTML. There is no framework, and no package is needed: Node.js 22 or later is enough.

```sh
node tools/stage.mjs      # builds the site into build/site/DENBOX-AI-Website
node tools/preview.mjs    # shows it at http://127.0.0.1:8471/DENBOX-AI-Website/
```

| Folder | What it holds |
| --- | --- |
| `content/` | The text of the pages, one Markdown file each |
| `data/site.json` | Address of the website, pages, menu, files that may be published, and `mascot`: his name, and the switch for the version with or without him |
| `data/claims.json` | Every statement about the app, with its state and its evidence. Evidence with `"in": "windows"` stands in the source of the Windows app |
| `data/experiments.json` | The experiments on the Notebook page: date, version, method, public record |
| `data/development.json` | Changes that are in no download, for the Versions page only |
| `data/media.json` | Film, living mascot, sound, 3D figure and screenshots. Today the living mascot and the 3D figure are there. An empty place leaves nothing on a page |
| `data/project.json` | What the public repositories offer: license, issues, private reporting, guide files |
| `data/sources.json` | Sentences that rest on other public pages, with the quotation |
| `data/models.json` | Catalog of models: publisher, license, format, sizes, numbers for the memory estimate, what DENBOX AI did with them. What nobody verified says `unknown` |
| `data/approved-releases.json` | Releases that were checked one by one for the website: `releases` for the Mac, `windows` for Windows |
| `data/rewrite.json` | Sentences about an older version that have to be written anew. `tools/check.mjs` refuses to pass while one of them is there |
| `data/releases.json`, `data/releases-windows.json` | Saved copies of the public release data for the Mac and for Windows, with the date of the last check |
| `design/` | Drawings of the mascot that the style page is made from, and `ARTWORK-LICENSE.md`, the notice for his artwork |
| `assets/` | Styles, icon and pictures. All colors and sizes are in `tokens.css`. A page loads only the scripts it needs: `models.js` filters the list of models, `calculator.mjs` is the calculator, `help.mjs` searches the Help page (`search.mjs` does the comparing), `world.mjs` leads the 3D world on the home page and `world/` draws it, `unfold.mjs` plays the mascot's unfolding on his own page after a click. `motion.mjs` pauses everything that moves or sounds together and knows the simple view. `film.mjs` belongs to the film, `alive.mjs` to the living mascot on his own page (it loads `living.mjs`, his module and his model when he may start, and `sounds.mjs` after a press), `figure.mjs` and `glb.mjs` to the 3D figure. They are published only when `data/media.json` fills their place. `fit.mjs` is the memory estimate, for the calculator and for the build |
| `tools/`, `test/` | Build, checks and tests. Never published |
| `test/tools/` | The one outside tool of the tests on GitHub: Playwright 1.66.1, Apache License 2.0, two packages, about 20 MB. It fetches its browsers itself. Not needed to build the website and never published |
| `docs/FIT.md` | Where every number of the memory estimate comes from |
| `docs/MEDIA.md` | Places for film, living mascot, sound, the 3D figure and screenshots: which files they need, and what happens without them |
| `docs/PLAN.md` | Routes, what each page answers, and the rules for the content |
| `docs/QUALITY.md` | Five quality targets with their checks, and the mascot at thumbnail size |

## Checks

```sh
node --test test/*.test.mjs                        # release rules, hostile text, build, inspection. No network
node tools/check.mjs                               # inspects the built site: files, links, structure, private data
node tools/crawl.mjs                               # walks through the built site like a visitor: titles, places, sitemap, missing pages
node tools/claims.mjs ../DENBOX-AI ../DENBOX-AI-for-Windows --assets   # compares every statement with the source of the two apps at their tags
node tools/labels.mjs ../DENBOX-AI                 # looks up the words in bold on the guide pages in the source of the app
node tools/example.mjs ../DENBOX-AI                # runs the source check of the app on the worked example of the tour. Needs python3
node tools/fit.mjs ../DENBOX-AI                    # compares the memory estimate with the app’s own code at its tag. Needs python3
node tools/development.mjs ../DENBOX-AI            # the changes in data/development.json are public and not in the release
node tools/privacy.mjs ../DENBOX-AI                # every server named in the app's code is on its privacy page
node test/places.mjs                                # film, sound, 3D and pictures with made-up files. Needs WEB_TOOLS as below
node test/figure.mjs                                # the real 3D figure on the tour: loading, slider, keyboard, everything that can go wrong. Needs WEB_TOOLS as below
node test/world.mjs                                 # the 3D world on the home page: every part, ten seconds at rest, scrolling both ways, mouse, keys, touch, sound, still pictures, contrast. Needs WEB_TOOLS as below
node tools/worldstill.mjs                           # draws the still pictures of the world again. Needs Google Chrome
node test/alive.mjs                                 # the living mascot on his own page: that he waits until somebody wakes him, Pause, Stop talking, his words cover nothing, when he doesn't come. --media test/media takes a stand-in. Needs WEB_TOOLS as below
node test/intrusion.mjs                            # hostile text and real intrusions in Chrome and WebKit. Needs WEB_TOOLS as below
node test/journey.mjs                              # from the home page to the download, by keyboard and by touch. Needs WEB_TOOLS
node test/audit.mjs                                # every page: Tab key, focus ring, 200% and 400% zoom, large letters, announcements. Needs WEB_TOOLS
node test/weight.mjs                               # kilobytes, time to the largest part and movement of every page, with a slowed processor and network. Needs WEB_TOOLS
node test/large.mjs                                 # the living mascot on narrow screens with letters up to twice as large: picture, words and buttons keep apart. Needs WEB_TOOLS
node test/layouts.mjs                              # every page on phones, tablets and desktops, upright and turned, by touch, with long names. Needs WEB_TOOLS
node tools/links.mjs                               # asks whether every outside address exists and data/project.json is right
node tools/sources.mjs                             # looks up the quotations in data/sources.json on other public pages
node tools/models.mjs                              # compares the model catalog with the public model pages. Never reads weights
WEB_TOOLS=/path/to/tools node test/browser.mjs     # Chrome and WebKit, four sizes, light and dark, accessibility
ENGINES=firefox,edge node test/journey.mjs          # other browsers, also for browser, audit and intrusion (test/engines.mjs)
```

`WEB_TOOLS` is a folder of your choice with `playwright` and `axe-core`. `AXE=off` runs `test/browser.mjs` without `axe-core` and says that it left the rules out.

`.github/workflows/checks.yml` checks every pull request: tests, statements, memory estimate, a build from the saved release data, files and links, a walk through every page, and the way from the home page to the download in Chromium, WebKit, Firefox and Edge. Firefox and Edge also run `test/browser.mjs`, without its accessibility rules. It may only read, needs no secret and publishes nothing. The same commands in a fresh copy of your last commit:

```sh
WEB_TOOLS=/path/to/tools node tools/gate.mjs ../DENBOX-AI ../DENBOX-AI-for-Windows
```

There the browsers come from `WEB_TOOLS`. Set `BROWSER_CHANNEL=chrome` to use the Chrome on your computer instead of Playwright's own Chromium. The suites `audit`, `layouts`, `places` and `intrusion` run on a developer's computer only, and so does `browser` in Chrome and WebKit.

## When the app has a new release

1. `node tools/releases.mjs` shows what GitHub offers and what differs from the saved copy.
2. Read the release and its `BUILD_VERIFICATION.md`. Put the tag, commit, size, checksum and signature first in `data/approved-releases.json`, then run `node tools/enter.mjs`: it writes the commit to `data/claims.json`, `data/models.json` and the workflow of the checks. The pages can be prepared before the image is built. Until every number is there, `tools/check.mjs` names what is missing and fails.
3. `node tools/releases.mjs --write` saves the new copy. Write down in `data/notices.json` what the version brought, if its release notes have no part “What is new”. Does it replace a version that nobody should use any more? Take that one off the list of approved releases and name it there under `replaced`, with the public notices, its day in `published` and an entry in `news`: the Versions page then no longer needs its release page, which may be gone. It is then never offered again, and the pages tell people who still have it.
4. `node tools/scene.mjs ../DENBOX-AI`, with the clone at the tag of the release, copies the 3D engine and writes down the commit it comes from. `tools/check.mjs` compares it with the commit of the release.
5. Go through `data/claims.json` and `data/models.json`: new tag and commit, new states. `tools/claims.mjs` names every sentence that no longer matches. The pages write `{mac}` and `{windows}` for the numbers of the versions, also in links. A link to an older version is refused everywhere but on the Versions page.
6. Run the checks and commit. `tools/check.mjs` refuses pages that describe a version which `data/releases.json` does not have, so they can't go online before the release.

The website is only built again when somebody publishes it. If that happens after a new preview came out and before these steps are done, there would be no download button at all, also none for the release before. So `node tools/stage.mjs --live` ends with an error then, for the Mac and for Windows, and nothing is published. It does the same while the release that the pages describe is still a draft. `tools/check.mjs` says the same of the saved copy.

### For Windows

The Windows app is a repository of its own, with its own numbers. `tools/lib/windows.mjs` offers its two files under the same rule: both match in name, address, size, checksum and commit, or there is no button.

1. Read the release and its notes. Put tag, commit, sizes and checksums first in `windows` in `data/approved-releases.json`.
2. Write the same tag and commit to `windows` in `data/claims.json`, and the commit to `.github/workflows/checks.yml`. Tests compare them.
3. `node tools/releases.mjs --write`. Then go through the `windows-` statements in `data/claims.json`, the box in `tools/lib/site.mjs` and the Windows parts of the pages. They may say no more than the notes of the release.
4. Is the new version signed, or no longer a preview? Then the build offers nothing until the words are written anew. `WINDOWS_WARNINGS` and `WINDOWS_TOO_MUCH` in `tools/check.mjs` say which words must and must not be there.

## With or without the mascot

The mascot is Denbo, the DENBOX robot. He is a character, never the name of a product or a download. `"mascot"` in `data/site.json` is the only place for his name on the pages, and `"shown"` there is the one switch. With `true` the website shows his drawings. With `false` the same pages come without any trace of him: a drawing of a page stands in his place, plain signs mark the tasks and chapters, and the icon is a neutral one. The words and links are the same, a test compares them. To try the other version without changing the file, put `MASCOT=on` or `MASCOT=off` before a command:

```sh
MASCOT=off node tools/stage.mjs                              # builds the version without him
MASCOT=off node tools/check.mjs                              # every check and suite takes it too
```

His artwork is `assets/icon.svg`, `assets/mascot-*.webp`, `assets/mascot-icon-*.png`, `assets/media/mascot*` and `design/mascot-*`. The version without him needs none of these files, and all its checks pass when they are deleted. His artwork is not under the MIT License: `design/ARTWORK-LICENSE.md` lists every file of it. `test/artwork.test.mjs` fails when a new picture is neither in that list nor known as one without him.

## Publishing

`.github/workflows/pages.yml` publishes only when a person starts it on `main` (Actions, Pages, Run workflow). All checks have to pass first. Then it builds the website with the current release data from GitHub and checks it again. GitHub Pages must be set to “GitHub Actions” once in the settings of the repository. To go back to an earlier state, revert the commit on `main` and start the workflow again. [docs/PUBLICATION.md](docs/PUBLICATION.md) records what was published and the commit to go back to.

## The address

`address` in `data/site.json` is the only place for it. Links, canonical addresses, the sitemap, the robots file, shared links and the folder for publishing follow from it. Capital letters count. For a domain of its own, set the domain in the settings of GitHub Pages and change this one line, for example to `https://example.org/`.

On `github.io` the robots file lies in the folder of this website, and search engines read only the one at the top of a host. It has an effect only with a domain of its own. Until then the sitemap has to be named in the search engine's own tools.

## License

The code and the text of this website are under the [MIT License](LICENSE). Denbo's artwork is not: Copyright (c) 2026 Lochan Pokharel, all rights reserved. You may pass on unchanged copies of DENBOX AI, of its source code and of its website with Denbo in them. Any other use of the artwork needs permission. See [design/ARTWORK-LICENSE.md](design/ARTWORK-LICENSE.md).
