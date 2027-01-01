---
title: Download for Mac and Windows
description: The DENBOX AI preview for Mac and the early preview for Windows, with sizes, checksums, warnings and what is missing.
claims: requirements free-memory space unsigned no-updates no-media-engines plan-signed open-source windows-preview windows-unsigned windows-terms windows-does windows-lacks windows-needs windows-data windows-updates
toc: yes
---
# Downloads

::lead Two apps, each with files of its own. DENBOX AI doesn’t run on iPhone, iPad or Android.

::download overview

::fine Already have the Mac app? [How to update to the newest version](#already-have-the-mac-app)

::download mac

## Check the file on a Mac

This shows whether your copy is the same file that was published. It doesn’t show who made it.

::checksum mac

## Why macOS stops this app

Apple gives developers a way to sign their apps and have them checked for known malware. Apple calls the check notarization. DENBOX AI has not gone through it yet, because that needs a paid membership the project doesn’t have.

So macOS can’t tell you who made this file or whether it was changed on the way. That protection is useful. Leave it switched on.

If you’re not certain about the file, don’t open it. Waiting for a stable version is a good decision.

## Install on a Mac

Do this only if you checked the file and trust where it comes from. Look at the memory of your Mac first. With 8 GB you may get no answer from a model. [How much is enough](page:fit)

1. Open the downloaded file and drag DENBOX AI to **Applications**.
2. Open DENBOX AI. macOS will probably not start it and show a message: Apple can’t check the app for malicious software. That is expected here, because Apple has not checked this app. Press **Done**, not **Move to Trash**.
3. Open **System Settings**, choose **Privacy & Security** and scroll down.
4. Press **Open Anyway** for DENBOX AI. The button is there only after step 2, and for about an hour. If you don’t see it, open the app once more and come back.
5. macOS warns you once more and asks for the password of your Mac. Go on if you are sure.

From then on the app opens like any other. The words and buttons can differ a little between versions of macOS.

These are the steps Apple describes in [Safely open apps on your Mac](https://support.apple.com/en-us/102445). They allow this one app and leave the protection on for everything else. On a Mac managed by a company or a school, the button may be missing. Ask the people who manage it.

The app is open? Then [set up a model and get your first answer](page:start).

**When you should stop.** The message in step 2 says only that Apple could not check the app. It is something else if macOS says that the app **will damage your computer**, that it **contains malware**, or that it is **damaged**. Then don’t open it. Move it to the Trash and [tell us](page:help#report-a-problem). A file can also get damaged during the download. If you want to try again, download it anew from this page and compare the checksum first.

## What you get on a Mac

- The app takes about 1.1 GB of disk space.
- No AI model is included. The app downloads one that fits your Mac [with your first message](page:start), or you [choose one yourself](page:models). It takes {models} more, depending on the model, and every model download has to leave 6 GB free after it.
- There is no engine for voice, recordings, video or making pictures in this file, and no decoder for sound and video.
- DENBOX AI is open source under the [MIT License](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/LICENSE). It contains [work by others](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/THIRD_PARTY_NOTICES.md), which keeps its own licenses.
- The license texts are in the app. In Finder, right-click DENBOX AI, choose **Show Package Contents** and open `Contents/Resources/licences/LICENCES.txt`. A few texts could not be found. The list of [work by others](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/THIRD_PARTY_NOTICES.md) names them.
- The two files on the release page that end in `.tar.gz` are the source code of parts made by others. You don’t need them to use the app.
- The app doesn’t update itself. [How to update](page:help#how-do-i-update-the-app).

### Already have the Mac app?

::outdated

[What was wrong in 0.23.0, and what can still be missed](page:versions#published-versions)

::download windows

### Already have the Windows app?

**Please update from 0.4.0.** Version {windows} corrects faults of privacy when something is looked up, and in temporary chats. A new version goes over the old one, and your chats and the model stay. [What was wrong, and what can still be missed](page:versions#windows)

## Check the file on Windows

This shows whether your copy is the same file that was published. It doesn’t show who made it.

::checksum windows

## Why Windows warns

A signature lets Windows check who made a file. The Windows files of DENBOX AI have none, so Windows warns before running them. The message is **Windows protected your PC**, with “Unknown publisher” under **More info**. It doesn’t mean that Windows found something harmful, and also not that Windows found the file safe.

**Smart App Control blocks the app.** With Smart App Control on, DENBOX AI can’t run on your PC yet. Leave Smart App Control on. Windows in S mode doesn’t open the app either. Please stay in S mode, because leaving it can’t be undone.

If you’re not certain about the file, don’t open it. Waiting is a good decision.

## Install on Windows

Do this only if you compared the checksum and trust this project.

1. Open the installer. If you took the ZIP instead, unpack all of it to the PC’s own disk and open `DENBOX AI.exe` there.
2. Windows shows **Windows protected your PC**. Press **Don’t run** if you are not sure. If you are sure, and the checksum was the same: **More info**, then **Run anyway**.
3. The installer shows [the terms for code of Microsoft](https://github.com/OpenIteration/DENBOX-AI-for-Windows/blob/v{windows}/installer/TERMS.txt). Read them. Without a yes to them, nothing is installed. In the ZIP they are the file `TERMS.txt`, and they count there too.
4. Press **Install**, then **Finish**. You find DENBOX AI in the Start menu.

**When you should stop.** If Windows or your virus scanner names a virus or a threat, don’t open the file, and [tell us](https://github.com/OpenIteration/DENBOX-AI-for-Windows/issues).

Is a part of Microsoft missing, WebView2 or the Visual C++ Redistributable? The app says so and names Microsoft’s page.

## What you get on Windows

::claims windows-does windows-agent windows-control windows-new windows-lacks windows-needs windows-data windows-updates

[The release page](https://github.com/OpenIteration/DENBOX-AI-for-Windows/releases/tag/v{windows}) has the whole list of what it can do and what it can’t do yet, the known faults, and how to remove the app. Keep your own copy of what you need.

## All versions

What is new in each version, its known limits, and what we are working on: [Versions and plans](page:versions).
