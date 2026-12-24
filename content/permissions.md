---
title: macOS permissions
description: Which macOS permissions DENBOX AI may ask for, what each one is for, and what still works if you say no.
claims: no-full-disk computer-use browse keychain no-media-engines
toc: yes
---
# Permissions

::lead You can chat and work with documents without giving the app any special permission. macOS asks you itself when a feature needs one.

## What the app may ask for

| Permission | What it is for | If you say no |
| --- | --- | --- |
| Accessibility | Pressing buttons and typing in other apps, during a task you started | The app can’t work in other apps |
| Screen Recording | Seeing the window of the one app it is working in | It works from the names of the buttons, without a picture |
| Microphone | Live voice chat | Voice chat stays off. You can type |
| Keychain | Saving passwords for connections you add | Those passwords can’t be saved |

The first two are needed only for computer use. They are given to a small helper called **DENBOX Control**, not to the whole app. The microphone belongs to a helper called **DENBOX Microphone**.

The current download has no speech engine, so you don’t need the microphone permission for it.

## What the app never asks for

- Full Disk Access. The app gets only the files and folders you pick, drop or paste.
- The camera.
- Notifications.

If a message in the name of DENBOX AI asks for one of these, say no and [tell us](page:help#report-a-problem).

## A permission is not a free pass

Even with the permissions switched on, computer use starts only when you choose it for a message. It asks before it presses or types. None of the models the app recommends is known to manage such tasks yet. [What we tried](page:tour#choose-a-model)

- You approve each app before it is read or used.
- Common password managers, terminals, browsers and finance apps and System Settings are off limits. The app knows them by name, and it doesn’t know every one. If it asks to use such an app, say no.
- Don’t let it write into a long note or a text with pictures. In 0.16.4 it can lose the part it didn’t read. Undo in that app (⌘Z) can bring it back.
- Switch both permissions off in System Settings while you don’t need computer use.
- Things like sending, buying, deleting or signing in are asked about every single time, if the button is in English. In 0.16.4 the app knows the most common English words for this, such as Send, Buy and Delete, but not every wording, and no other language. So don’t allow ordinary buttons for the rest of a task on a page where something can be bought, sent or deleted.
- For ordinary buttons you can choose to be asked only once per app and task.
- You type passwords and codes yourself. The app doesn’t fill them in.

::claims computer-use browse

## Change your mind later

1. Open **System Settings** and choose **Privacy & Security**.
2. Open **Accessibility** or **Screen Recording**. The name can differ a little between macOS versions.
3. Switch **DENBOX Control** off.

In the app, **Preferences**, then **Setup** shows what is switched on right now.

## A switch is on, but nothing happens

After some updates macOS treats the helper as a new program. Select the old **DENBOX Control** entry, remove it with the minus button, and allow it again when the app asks.
