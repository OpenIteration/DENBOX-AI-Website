# Publication record

Who publishes this website, what was published, and how to go back.

- **Address:** <https://openiteration.github.io/DENBOX-AI-Website/> (GitHub Pages).
- **Deployment owner:** the owner of the GitHub account OpenIteration, which holds this repository. A publication needs a person who starts it.
- **How:** merge into `main`, then Actions, Pages, Run workflow on `main`. `.github/workflows/pages.yml` runs all checks first. A push alone publishes nothing.
- **Check afterwards:** open the live pages, and follow the download link without signing in. Its size must be the one on the Downloads page.

## Publications

Add a line for each one. The rollback target is the commit that was live before.

| Date | Commit on `main` | What | Workflow run | Rollback target |
| --- | --- | --- | --- | --- |
| 24 December 2026 | `a9865fe` | Website for 0.17.0 (pull request 12) | 51595423899 | `0f428f9` |
| 24 December 2026 | `e300427` | Website for 0.17.1 (pull request 13) | 51655551425 | `a9865fe` |
| 24 December 2026 | `38943ac` | Fixes after 0.17.1 (pull request 14) | 51665016496 | `e300427` |
| 25 December 2026 | `8e70bad` | The first preview for Windows (pull request 15) | 51747740092 | `38943ac` |
| 25 December 2026 | `5de58fc` | Website for 0.18.1 (pull request 16) | 51794713635 | `8e70bad` |
| 28 December 2026 | `72c43ce` | Website for 0.19.0 and Windows 0.2.0 (pull request 17) | 52413421377 | `5de58fc` |
| 28 December 2026 | `b299e13` | The 3D lamp stands on one table again (pull request 18) | 52419646427 | `72c43ce` |
| 29 December 2026 | `554c16a` | The home page is one 3D world (pull request 19) | 52464394921 | `b299e13` |
| 29 December 2026 | `f652def` | Sound on the home page is on by default (pull request 21) | 52473537130 | `554c16a` |
| 29 December 2026 | `f78c2d7` | Denbo wakes up on the home page and walks about (pull request 22) | 52480206460 | `f652def` |
| 29 December 2026 | `c668968` | Website for 0.19.1 (pull request 23) | 52675388676 | `f78c2d7` |
| 30 December 2026 | `d19d195` | Website for 0.20.0 (pull request 24) | 52716982324 | `c668968` |
| 30 December 2026 | `73d2b44` | Website for DENBOX AI 0.21.0 (pull request 25) | 52842522460 | `d19d195` |
| 31 December 2026 | `f055a98` | Website for DENBOX AI 0.22.0 and Windows 0.3.0 (pull request 26) | 52892086390 | `73d2b44` |
| 31 December 2026 | `e837c99` | Website for DENBOX AI 0.23.0 and Windows 0.4.0 (pull request 27) | 52968438016 | `f055a98` |
| 31 December 2026 | `e297d44` | DENBOX AI for Windows 0.4.1 (pull request 28) | 53030036404 | `e837c99` |

Going back from `e300427` to `a9865fe` takes the download off the website: that version doesn’t know 0.17.1. Before all of these, `0f428f9` (pull request 11, run 51523295032) was live. It is the version that says the downloads are paused and offers none.

Earlier publications are in the list of runs of the Pages workflow on GitHub.

## Going back

1. Revert the commit on `main` (`git revert <commit>`, for a merge commit `git revert -m 1 <commit>`), in a pull request like any other change.
2. When its checks pass, merge it and start the Pages workflow on `main` again.
3. Do the check above, and add a line to the table.

Before going back, two things:

- A publication takes the release data from GitHub as it is that day. An older commit that doesn’t know the newest release of the app would have no download button, also none for the release before it (README, “When the app has a new release”). Since the website for 0.19.0, the workflow stops then and the live website stays as it is. A commit from before that is published without the buttons.
- An older commit may offer or describe a version of the app that was replaced since. `data/notices.json` of today lists them.
