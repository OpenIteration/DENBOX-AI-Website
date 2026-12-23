---
title: Help
description: Answers for setting up DENBOX AI, slow answers, failed downloads, missing permissions, updates, backups and removing your data.
claims: requirements model-hub no-updates backup remove-data diagnostics no-media-engines issue-voice-stop
toc: yes
---
# Help

::lead Find your question below. All answers are for version 0.16.0, the developer preview.

## Getting started

### Can my Mac run it?

It needs an Apple chip (M1 or later) and macOS 14 or later. [Here is how to check](page:compatibility#find-out-which-mac-you-have).

### macOS won’t open the app. What should I do?

That is expected with this preview, because Apple has not checked it. Read [why macOS stops this app](page:downloads#why-macos-stops-this-app) and then decide. Don’t switch off any protection of your Mac for it.

### Do I need an account?

No. You need a Hugging Face account only for cloud models, and for models whose publisher asks for one.

### The app says “No model chosen”

The app can’t answer without an AI model, and none is included. Open **Preferences**, then **Model**. Download the recommended one, or choose a folder with a model you already have. [Help with choosing](page:models).

## Downloading a model

### The download stopped

Open **Preferences**, then **Model**, and press **Resume**. The app continues where it stopped. Check your internet connection and the free space on your disk. The app wants 2 GB to stay free on top of the model.

### It says a file is wrong

The app compares every file with the checksum on Hugging Face. If they differ, it deletes the file and doesn’t use it. Start the download again. If it happens again, choose another model.

### The model is not offered, or says it can’t be used

The app shows the reason next to the model. The usual ones are:

- It needs more memory than your Mac can spare. Choose a smaller one.
- It has a format the app can’t run, such as GGUF.
- It needs its own program code. The app never runs that.
- Its publisher has to approve you first on Hugging Face.

## Using the app

### Answers are slow

1. Open **Preferences**, then **Performance**. You see the memory, the heat and the speed of your last answers.
2. If the memory is nearly full, close other apps.
3. Choose a smaller model. This helps the most.
4. Plug in your Mac. The app saves power when the battery is at 20% or less, or when the Mac is hot.

### The answer is wrong

AI models make mistakes, and they sound sure of themselves when they do. Ask again in other words, or try a larger model. For facts from your own documents, use Knowledge and open the source it names.

### It didn’t read my whole document

The app gives the model up to 18,000 characters of each attached document, and the answer says so. For a long document, add it in **Preferences**, then **Knowledge**, and ask your questions there.

### Voice, video or pictures don’t work

This download has no engine for them, and the app tells you so. Voice chat, reading recordings and making pictures are not possible with it.

### It can’t press anything in another app

Computer use needs two permissions for **DENBOX Control**. Open **Preferences**, then **Setup**, to see whether they are on. If they are on and nothing happens, [remove the entry and allow it again](page:permissions#a-switch-is-on-but-nothing-happens). Some apps are off limits on purpose, for example password managers and browsers.

### How do I stop it at once?

Press Stop in the chat, or Control-Option-Command-period from any app. A step that is already under way can still finish. Nothing after it is done.

## When something breaks

### The app closed by itself

Open it again. Your chats are saved, but the last half second of typing can be lost. If it happens three times within half an hour, the app offers a safe mode.

### What is the safe mode?

It starts the app without scheduled tasks, connected tools and extra skills. Your chats, files and the model still work. You turn it on and off in **Preferences**, then **Diagnostics**. Nothing is deleted.

### How do I look for the cause?

Open **Preferences**, then **Diagnostics**, and run the check. You can save a report. It contains no chats and stays on your Mac until you give it to someone.

## Updates, backups and removal

### How do I update the app?

The app doesn’t update itself. Look at [Downloads](page:downloads) for a newer version, check the file, quit the app and drag the new one over the old one. Your chats and models stay. Make a backup first.

### How do I make a backup?

Open **Preferences**, then **General**, and choose **Back up chats, files and cases…**. You get one file. Models, passwords and tokens are not in it. The backup can be read by anyone who has the file, so keep it in a safe place.

### How do I restore it?

In the same place, choose **Restore from a backup…**. The app checks every file first. What you have now is not deleted. It moves to a folder called Backups.

### How do I remove everything?

1. In the app, open **Preferences**, then **Privacy**, and choose **Remove data from this Mac…**.
2. Tick what should go. The app closes, opens again and moves it to the Trash.
3. Quit the app and drag it from **Applications** to the Trash.
4. Empty the Trash when you’re sure.

## Report a problem

Look at the [open issues on GitHub](https://github.com/OpenIteration/DENBOX-AI/issues) first. If yours is new, open an issue. You need a free GitHub account. Tell us the version, which you find in **Preferences**, then **About**, what you did and what happened.

**Issues are public.** Don’t post chats, documents, passwords or tokens.

**Is it a security problem?** Then don’t describe it in public. Open an issue with the title “Security contact” and no details. You’ll get a private way to send them. [The security page](https://github.com/OpenIteration/DENBOX-AI/blob/main/SECURITY.md) explains it.
