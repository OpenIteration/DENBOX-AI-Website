# Plan of the website

The website answers three questions, in this order: What is DENBOX AI? Does it fit my computer? Which file is the right one, and what should I know before I open it? It is written for people who are not engineers. Everything essential is plain HTML and works without JavaScript.

## Routes

| Route | Question it answers | Order of the content | State |
| --- | --- | --- | --- |
| `/` | What is this, and is it for me? | What it is, the button and the state of the release, the mascot as a still picture or a drawing of a page, facts at a glance, three things you can do, what stays private, what works today, what to know before downloading | built |
| `/tour/` | What does using it look like? | First a question, its answer and the sentence on page 3 it rests on. Then finding a passage, choosing a model, a file, a project, an approval that ends with a no, the coding agent, linked documents, the 3D workspace, tools and plugins. Invented project, marked as an illustration | built |
| `/scene/` | What is the 3D workspace like? | A sample of the workspace in the Mac app, labelled as not the app: the folding lamp over an invitation and its budget. Rotate, bend the arm, hinge, raster and ray-traced light, guest count with undo. A still picture and a table without scripts. The same stage is on Home and Tour | built |
| `/start/` | How do I get my first answer? | Before you begin, a recommended model, an existing model folder, the first answer, what to do if something stops. Labels as in the app | built |
| `/moonrise/` | What could changing one fact look like? | An example of linked documents, labelled as not the app: made-up supper, guests 16 to 24, review, calculation and evidence, undo, a $15 branch, sample budget. The same example written out without scripts. Linked from Home and Tour | built |
| `/models/` | Which model is right for me? | What the app suggests as a ladder of memory, ten models to search and filter, also by the memory of the Mac, what each task needs, names and formats, own models, licenses. The way to the calculator stands at the top | built |
| `/fit/` | Will it run on my Mac? | Calculator with every part of the estimate, the less common settings folded under “Fine-tune”, usual cases as a table, find your memory, how the estimate is made and what it leaves out | built |
| `/gpu-memory/` | What does PerfLimiter have to do with it? | Optional. An example with sample numbers, restart after a change, no connection in the released app, no access from a website | built |
| `/downloads/` | Which file do I get, and is it safe? | Overview, the files for the Mac, the files for Windows with their warnings. Then for each system apart: checking the file, why the system warns, installing, what is inside. All versions | built |
| `/versions/` | What is new, and what comes next? | Release history from the release data. Under it, clearly apart, work that is in no download, without dates | built |
| `/help/` | Something doesn’t work. What now? | Answers for setup, slow answers, permissions, downloads, recovery. A search lists the ones that fit, five common questions stand as links | built |
| `/privacy/` | What does the app do with my data? | What stays on the Mac, what goes online and when, cloud models and what they get, tokens, reports, removal, permissions | built |
| `/privacy/website/` | And this website? | What the browser loads, what you type, what GitHub records as host, where links lead | built |
| `/permissions/` | Why does macOS ask me this? | What may be asked, what is never asked, what a permission does not allow, how to change it | built |
| `/compatibility/` | Will it work on my Mac? | Find out your Mac, needs, what was tested and what was not, models, files, Windows | built |
| `/notebook/` | What has really been measured? | Five dated experiments with method, Mac, limits and public record; open questions apart, without numbers | built |
| `/project/` | Where is the source, and whom can I ask? | Source, licenses, help, how to report a security problem, taking part. What GitHub offers comes from `data/project.json`; missing files are named as missing | built |
| `/media/` | Can I watch or listen to it? | Films with captions and transcript, pictures | planned. The route is added with the first finished film, not before |
| `/style/` | How is the website built? | The mascot, colors, contrast, type, focus, spacing, movement, the coloured edge | built, not in the menu |
| `/404.html` | Where am I? | What happened, ways back | built |

The menu at the top holds the four pages of a first visit: Tour, Models, Downloads, Help. On a phone a Menu button shows all pages. The browser itself opens and closes it (`popover`), so it works without scripts. Browsers without `popover` show the menu all the time. The bottom of every page lists all pages.

## A first visit

1. **Home**: private, on the Mac, developer preview, not signed. The second button leads to the Mac check.
2. **Compatibility**: chip, macOS and memory in five steps. The memory number leads on to the models.
3. **Models**: what the app suggests, and ten models to compare. **Will it run?** calculates what fits.
4. **Downloads**: the warning comes first, then name, size and checksum, then the button. Windows has the same order in its own box.
5. **Help**: for the moment when something doesn’t work.

## Rules

- **Statements.** A page may only claim what stands in `data/claims.json`, with its state: *available*, *preview* or *planned*. Work that is only on unreleased branches is *planned*. `tools/claims.mjs` compares each statement with the tagged source of the app.
- **Models.** Numbers come from `data/models.json`, each entry with a link to the exact version of its public page. A model is called *tested* only if the app’s own records name it. Everything nobody verified is shown as “not known”, never left out. The page can search and filter the list with `assets/models.js`; without scripts all models are shown.
- **Downloads.** Only files of public releases of `OpenIteration/DENBOX-AI` and, for Windows, of `OpenIteration/DENBOX-AI-for-Windows`, only after a review in `data/approved-releases.json`, and only if tag, name, size and checksum match. Otherwise there is no button, just the way to the official release page. A version that was replaced because of a security problem (`data/notices.json`) is never offered, and three pages tell people who still have it what to do.
- **Windows.** An early preview from `OpenIteration/DENBOX-AI-for-Windows`, never mixed with the Mac: own repository, own list of reviews, own saved copy, own box after the one for the Mac, own steps. The pages say no more than the notes of its release. Before its files stand: early preview, not signed, Smart App Control blocks it and stays on, tested on no real PC, which PCs, the terms for Microsoft’s code, and the link to what is missing. Every page that speaks of it leads there, and `tools/check.mjs` refuses a page without that. No script looks at which system a visitor has: both are on one page, named in every button.
- **With or without the mascot.** One switch, `mascot.shown` in `data/site.json`. Both versions have the same pages, words and links. In the texts a line that begins with `?mascot` stands only with him, one with `!mascot` only without him. In `assets/site.css` the rules between “only with the mascot” and “until here” are left out without him.
- **The tour’s guide.** Three chapters with the mascot’s three fins, or three plain signs, the same ones as on the home page. His drawing unfolds from chapter to chapter, from a closed cube to hovering, as three still pictures. Back, Next and the list are plain links to the chapters, and pose and caption stand at the chapter, so every way there shows the same. No script, no movement, no change to scrolling. The 3D view of the mascot is an extra behind a button and changes none of this, see `docs/MEDIA.md`. Captions are written once, in the `:::guide` block of `content/tour.md`.
- **Film, sound, 3D and pictures of the app.** Their places exist and are empty. An empty place leaves nothing on a page. `docs/MEDIA.md` says what each needs.
- **Not released yet.** `data/development.json` is shown on the Versions page only. It never changes a download or a statement about the released app; a test builds the website with and without it. When a newer version is published, the list disappears until it was checked again.
- **Motion.** The still picture on the home page is complete by itself. If the place `alive` in `data/media.json` is filled, the mascot comes to life over it when somebody presses “Wake Denbo”, and then "Pause", "Stop talking" and "Sounds on" are there (`docs/MEDIA.md`). He unfolds only after a click on “Watch Denbo unfold”, once, without sound, and ends on the still picture. The button has its own strip below or beside the picture and never covers the mascot. It also pauses everything that plays (`docs/MEDIA.md`). It is not there without scripts, with Reduce Motion or when data should be saved. The frames are one WebP sheet, loaded by the click. A canvas shows them exactly over the picture, so the page needs no permission for video and the colors stay the same.
- **Movement.** Nothing moves at rest. An answer to a press takes 140 ms (`--quick`), a move in space 280 to 300 ms (`--move`, the view of the lamp). The home page opens on the still picture of the lamp, and its live scene takes the same place after a press. The story below it (`tools/lib/story.mjs`) follows the scrolling and nothing else, has a link to skip it, and stands there complete where a browser doesn't know scroll timelines, without scripts and with Reduce Motion. Browsers that know view transitions fade from page to page. The others change the page as always.
- **The coloured edge.** `--spectrum`, taken from the glass rim of the lamp. It is an ornament and never the only sign of something.
- **Ground of the pictures.** It has the color of the page (`--stage`), only the mascot’s shadow and the light under him differ. If `--stage` changes, the pictures have to be made again.
- **No** analytics, cookies, outside fonts, outside scripts, download counts, reviews or slogans.
- **Scripts.** Only a file of our own, only on the page that names it in `data/site.json`, and only for comfort. It sends and stores nothing, and takes functions only from other files of ours, named in its first lines. The calculator stands beside a table that answers the usual cases without it. `tools/check.mjs` refuses everything else.
- **Looks.** All colors and sizes are in `assets/tokens.css`. They follow the shared specification of the mascot. `/style/` shows them with their measured contrast. That page is in no menu, not in the sitemap and closed to search engines.
- **Shared links.** Each page has its own title, description and address, and one neutral picture for all (`assets/share.png`, drawn from `design/share.svg`). It doesn't show the mascot. To use another picture, replace the file and the words in `share` in `data/site.json`; without `share` the links work without a picture.
- **Text from elsewhere** (release notes, names, model data) is never trusted. Four layers, each tested with made-up hostile text:
  1. `tools/lib/releases.mjs` and `tools/lib/text.mjs` take only known fields, without invisible characters, and links only into the app's own repository. Data that becomes part of an address or a class has a fixed form.
  2. Markdown and data are written into a page as text, never as HTML.
  3. `tools/lib/markup.mjs` reads every finished page against a list of the elements, attributes and addresses that this website uses. Anything else stops the build. `tools/check.mjs` does it again on the staged files.
  4. The rules in each page (Content Security Policy) let a browser load files of this website only.
- **Limits of the rules in a page.** GitHub Pages sends no headers of ours. So nothing forbids other websites to show ours in a frame, and a forwarding `meta` would not be stopped by the browser, only by layer 3.
- **Secrets.** The build needs none. The token of the workflow goes to `api.github.com` only, and the build stops if its value, or that of another setting that sounds like a secret, stands in a file.
- **Yellow** is for the one main action of a page. **Cyan** is for the focus ring and live information.
