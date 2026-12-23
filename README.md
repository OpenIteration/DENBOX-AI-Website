# DENBOX AI website

The static website of [DENBOX AI](https://github.com/OpenIteration/DENBOX-AI), a private AI workspace for Apple Silicon.

**Status: in development. The site is not published yet.**

Markdown and JSON in this repository become plain HTML. There is no framework, and no package is needed: Node.js 22 or later is enough.

```sh
node tools/stage.mjs      # builds the site into build/site/DENBOX-AI-Website
node tools/preview.mjs    # shows it at http://127.0.0.1:8471/DENBOX-AI-Website/
```

| Folder | What it holds |
| --- | --- |
| `content/` | The text of the pages, one Markdown file each |
| `data/site.json` | Pages, menu, base path, files that may be published |
| `data/claims.json` | Every statement about the app, with its state and its evidence |
| `data/models.json` | Catalog of models: publisher, license, format, sizes, numbers for the memory estimate, what DENBOX AI did with them. What nobody verified says `unknown` |
| `data/approved-releases.json` | Releases that were checked one by one for the website |
| `data/releases.json` | Saved copy of the public release data, with the date of the last check |
| `assets/` | Styles and icon. All colours and sizes are in `tokens.css`. `fit.mjs` is the memory estimate, not on a page yet |
| `tools/`, `test/` | Build, checks and tests. Never published |
| `docs/FIT.md` | Where every number of the memory estimate comes from |
| `docs/PLAN.md` | Routes, what each page answers, and the rules for the content |

## Checks

```sh
node --test test/*.test.mjs                        # release rules, hostile text, build, inspection. No network
node tools/check.mjs                               # inspects the built site: files, links, structure, private data
node tools/claims.mjs ../DENBOX-AI --assets        # compares every statement with the source of the app at its tag
node tools/fit.mjs ../DENBOX-AI                    # compares the memory estimate with the app’s own code at its tag. Needs python3
node tools/models.mjs                              # compares the model catalog with the public model pages. Never reads weights
WEB_TOOLS=/path/to/tools node test/browser.mjs     # Chrome and WebKit, four sizes, light and dark, accessibility
```

The last one needs `playwright` and `axe-core` in a folder of your choice. They are not part of this project.

## When the app has a new release

1. `node tools/releases.mjs` shows what GitHub offers and what differs from the saved copy.
2. Read the release and its `BUILD_VERIFICATION.md`. Add the tag, size, checksum and signature to `data/approved-releases.json`.
3. `node tools/releases.mjs --write` saves the new copy.
4. Go through `data/claims.json` and `data/models.json`: new tag and commit, new states. `tools/claims.mjs` names every sentence that no longer matches.
5. Run the checks and commit.

Until then the website shows no download button for the new release.

## Publishing

`.github/workflows/pages.yml` checks every pull request. It publishes only when a person starts it on `main` (Actions, Pages, Run workflow). GitHub Pages must be set to “GitHub Actions” once in the settings of the repository. To go back to an earlier state, revert the commit on `main` and start the workflow again.

## License

[MIT](LICENSE)
