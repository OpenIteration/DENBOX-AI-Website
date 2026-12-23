---
title: Download for Mac
description: The current DENBOX AI preview for Mac, with its size and checksum and what is missing before a stable version.
claims: requirements free-memory space unsigned no-updates no-media-engines plan-signed no-windows open-source
toc: yes
---
# Downloads

::lead DENBOX AI for Mac is a developer preview. Here is what you can get today, what is missing, and how to check a file before you open it. There is no Windows version to download.

::outdated

::download overview

::download mac

::download windows

## Check the file

This shows whether your copy is the same file that was published. It doesn’t show who made it.

::checksum

## Why macOS stops this app

Apple gives developers a way to sign their apps and have them checked for known malware. Apple calls the check notarization. DENBOX AI has not gone through it yet, because that needs a paid membership the project doesn’t have.

So macOS can’t tell you who made this file or whether it was changed on the way. That protection is useful. Leave it switched on.

If you’re not certain about the file, don’t open it. Waiting for a stable version is a good decision.

## Install the preview

Do this only if you checked the file and trust where it comes from. Look at the memory of your Mac first. With 8 GB you may get no answer from a model. [How much is enough](page:fit)

1. Open the downloaded file and drag DENBOX AI to **Applications**.
2. Open DENBOX AI. macOS will probably say that it can’t check the app.
3. Open **System Settings**, choose **Privacy & Security** and scroll down.
4. If macOS offers it there, press **Open Anyway** for DENBOX AI. macOS then asks you once more.

These are the steps Apple describes in [Safely open apps on your Mac](https://support.apple.com/en-us/102445). They allow this one app and leave the protection on for everything else. On a Mac managed by a company or a school, the button may be missing. Ask the people who manage it.

The app is open? Then [set up a model and get your first answer](page:start).

If macOS says that the app contains malware or will damage your computer, don’t open it. Delete it and [tell us](page:help#report-a-problem).

## What you get

- The app takes about 1.1 GB of disk space.
- No AI model is included. You [choose one in the app](page:models), and it takes {models} more, depending on the model.
- There is no engine for voice, recordings, video or making pictures in this file, and no decoder for sound and video.
- DENBOX AI is open source under the [MIT License](https://github.com/OpenIteration/DENBOX-AI/blob/v0.16.3/LICENSE). It contains [work by others](https://github.com/OpenIteration/DENBOX-AI/blob/v0.16.3/THIRD_PARTY_NOTICES.md), which keeps its own licenses.
- The license texts are in the app. In Finder, right-click DENBOX AI, choose **Show Package Contents** and open `Contents/Resources/licences/LICENCES.txt`. A few texts could not be found. The list of [work by others](https://github.com/OpenIteration/DENBOX-AI/blob/v0.16.3/THIRD_PARTY_NOTICES.md) names them.
- The two files on the release page that end in `.tar.gz` are the source code of parts made by others. You don’t need them to use the app.
- The app doesn’t update itself. [How to update](page:help#how-do-i-update-the-app).

## All versions

What is new in each version, its known limits, and what we are working on: [Versions and plans](page:versions).
