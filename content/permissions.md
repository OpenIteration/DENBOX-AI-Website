---
title: macOS permissions
description: Which macOS permissions DENBOX AI may ask for, what each one is for, and what still works if you say no.
claims: no-full-disk computer-use browse keychain no-media-engines
toc: yes
---
# Permissions

::lead You can chat and work with documents without giving the app any special permission. macOS asks you itself when a feature needs one.

::mac-note

:::sides
Chat and documents | No special permission
Computer use, if you choose it | **Accessibility** and **Screen Recording** | Both go to a small helper, **DENBOX Control**, not to the whole app
:::

## What the app may ask for

| Permission | What it is for | If you say no |
| --- | --- | --- |
| Accessibility. Only for computer use, a preview | Pressing buttons and typing in other apps, during a task you started | The app can’t work in other apps |
| Screen Recording. Only for computer use, a preview | Seeing the window of the one app it is working in | It works from the names of the buttons, without a picture |
| Microphone and Speech Recognition, if you press **Speak** while DENBOX names your files | Writing down what you say about the names, on your Mac | You can type |
| Keychain | Saving passwords for connections you add, the key of a search service, and the key of the Secure Folder | They can’t be saved |
| Touch ID or your password | Opening the Secure Folder, if you switched it on | The folder stays closed |

The first two are needed only for computer use. They are given to a small helper called **DENBOX Control**, not to the whole app. The microphone belongs to a helper called **DENBOX Microphone**.

The current download has no speech engine for voice chat. **Speak** uses the speech recognition of macOS on your Mac.

## What the app never asks for

- Full Disk Access. The app gets only the files and folders you pick, drop or paste.
- The camera.
- Notifications.

If a message in the name of DENBOX AI asks for one of these, say no and [tell us](page:help#report-a-problem).

## A permission is not a free pass

Even with the permissions switched on, computer use starts only when you choose it for a message. It asks before it presses or types. For a small task you see a plan first, and one yes covers its plain steps. None of the models the app recommends is known to manage longer tasks yet. [What we tried](page:models#which-model-each-task-needs)

Switch **DENBOX Control** off in System Settings while you don’t use tasks in Mac apps. It is made to work for DENBOX AI only, but without a developer signature nobody can promise that.

### You decide

- You approve each app before it is read or used.
- Things like sending, buying, deleting or signing in are asked about every single time. The app knows the words for this in 34 languages. It asks about a button whose name it doesn’t understand too, unless that button is in a plan you agreed to. So read the plan first.
- You can allow showing, hiding, sorting and selecting, and typing into empty fields, for the rest of a task, so that the app asks less often.

### What it leaves alone

- You type passwords and codes yourself. The app doesn’t fill them in.
- The common password apps, terminals, browsers and finance apps are off limits, and System Settings too. The app doesn’t know every such app. If it asks to use one, say no.
- It doesn’t write into a long note, or into a text with pictures, links or formatting, because the rest could get lost. The task says so. Write there yourself.

### What it can miss

- The app goes by the name of a button. It doesn’t notice a page or an app that gives a button a false name. So allow only websites and apps you trust.

::claims computer-use browse

## Change your mind later

This is about computer use. The microphone has a switch of its own in the same place, under **Microphone**.

1. Open **System Settings** and choose **Privacy & Security**.
2. Open **Accessibility** or **Screen Recording**. The name can differ a little between macOS versions.
3. Switch **DENBOX Control** off.

In the app, **Preferences**, then **Setup** shows what is switched on right now.

## A switch is on, but nothing happens

After some updates macOS treats the helper as a new program. An update from 0.16 is one of them: macOS asks for both permissions once more when you next use a task in Mac apps. Chats and documents need neither of them.

If a switch is already on but does nothing, select the old **DENBOX Control** entry, remove it with the minus button, and allow it again when the app asks.
