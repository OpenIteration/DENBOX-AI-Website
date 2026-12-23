# Plan of the website

The website answers three questions, in this order: What is DENBOX AI? Does it fit my Mac? Which file is the right one, and what should I know before I open it? It is written for people who are not engineers. Everything essential is plain HTML and works without JavaScript.

## Routes

| Route | Question it answers | Order of the content | State |
| --- | --- | --- | --- |
| `/` | What is this, and is it for me? | What it is, the button and the state of the release, facts at a glance, three things you can do, what stays private, what works today, what to know before downloading | built |
| `/tour/` | How does it work in practice? | Three situations: choose a model, find a passage in a document, approve an action. Each with its steps, its limit and its state | built as text. Rivet, the 3D scene and pictures come with S13 to S17 |
| `/models/` | Which model fits my Mac? | Find your memory, recommended models, the formula with an example, formats, own models, licenses | built as text. The “Will it run?” calculator goes into the section of that name with S18 to S23 |
| `/downloads/` | Which file do I get, and is it safe? | Stable, preview, Windows, then why macOS stops the app, checking the file, installing, what is inside, all versions | built |
| `/help/` | What do I do when something doesn’t work? | Getting started, downloading a model, using the app, when something breaks, updates and backups, reporting a problem | built. Search comes with S30 |
| `/privacy/` | What leaves my Mac? | The app: what stays, what goes online and when, cloud, passwords, removal. Then this website | built |
| `/permissions/` | Why does macOS ask me this? | What may be asked, what is never asked, what a permission does not allow, how to change it | built |
| `/compatibility/` | Will it work on my Mac? | Find out your Mac, needs, what was tested and what was not, models, files, Windows | built |
| `/notebook/` | What was measured, and how? | Dated entries with the Mac, the method and the limit, open questions, records | built. More entries with S31 |
| `/media/` | Can I watch or listen to it? | Films with captions and transcript, pictures | planned. The route is added with the first finished film, not before |
| `/404.html` | Where am I? | What happened, ways back | built |

The menu at the top holds the four pages of a first visit: Tour, Models, Downloads, Help. The bottom of every page lists all pages.

## A first visit

1. **Home**: private, on the Mac, developer preview, not signed. The second button leads to the Mac check.
2. **Compatibility**: chip, macOS and memory in five steps. The memory number leads on to the models.
3. **Models**: a table and the formula say what fits.
4. **Downloads**: the warning comes first, then name, size and checksum, then the button.
5. **Help**: for the moment when something doesn’t work.

## Rules

- **Statements.** A page may only claim what stands in `data/claims.json`, with its state: *available*, *preview* or *planned*. Work that is only on unreleased branches is *planned*. `tools/claims.mjs` compares each statement with the tagged source of the app.
- **Models.** Numbers come from `data/models.json`, each entry with a link to the exact version of its public page. A model is called *tested* only if the app’s own records name it. Everything nobody verified is shown as “unknown”, never left out.
- **Downloads.** Only files of public releases of `OpenIteration/DENBOX-AI`, only after a review in `data/approved-releases.json`, and only if tag, name, size and checksum match. Otherwise there is no button, just the way to the official release page.
- **Windows.** In development, nothing to download.
- **No** analytics, cookies, outside fonts or scripts, download counts, reviews or slogans.
- **Looks.** All colours and sizes are in `assets/tokens.css`. They are neutral until the design specification is approved.
