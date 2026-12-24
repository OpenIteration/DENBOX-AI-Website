---
title: Get started: from first start to first answer
description: From the first start to the first answer: set up a recommended AI model or use a model folder you already have, and what to do if something stops.
claims: requirements free-memory unsigned model-hub model-check no-model-code local-chat
toc: yes
---
# Get started

::lead DENBOX AI is open and asks for an AI model. This page takes you from there to your first answer. The words in bold are the ones you see in the app, version 0.16.4.

::actions [Set up a recommended model](#set-up-a-recommended-model) | [Use a model folder you have](#use-a-model-folder-you-already-have)

## Before you begin

- You need a Mac with an Apple chip (M1 or later) and macOS 14 or later. [Check yours](page:compatibility#find-out-which-mac-you-have).
- You need enough free memory for each answer, about 4 GB with the smallest recommended model and about 8 GB with the other two. With 8 GB in all, that may not be enough. [How much is enough](page:fit).
- The app is a developer preview. It is not signed with an Apple Developer ID and not notarized by Apple. [Read what that means and how to open it](page:downloads#why-macos-stops-this-app).
- You need free disk space: about 1.1 GB for the app, {models} for a model, depending on the model, and 2 GB that stay free.
- You need the internet for the download. After that, chatting works without it.

At the first start you see **Get started with DENBOX AI**. If you closed that window, open **Preferences**, then **Model**. Everything below is there too.

## Set up a recommended model

Choose this if you don’t have a model yet.

1. Look at **Recommended local AI**. The list below it holds up to three models. The one marked “Suggested” is meant for the memory of your Mac.
2. Read the line below: the size of the download and the memory the model needs while it answers. The memory is an estimate. [You can calculate it yourself](page:fit).
3. Press **Download and set up**. The app opens the page **Model** and shows how far it is. With **Pause** and **Resume** you can stop and continue later.
4. Wait for **Ready**. Before that the app compares every file with the checksum on Hugging Face, loads the model and asks it for a test answer.
5. Press **Use this model**. The model then has the mark **In use**, and its name stands under **Answering now**.

Do you want a different model? Press **Browse** on the first screen and search under **Browse Hugging Face**. [Ten models compared](page:models#compare-models)

## Use a model folder you already have

Choose this if a model in the MLX format is already on your Mac. The folder has to hold the file `config.json` and at least one file that ends in `.safetensors`.

1. Press **Browse** on the first screen, or open **Preferences**, then **Model**.
2. Press **Check a model folder…** and choose the folder. The app only reads the files. It runs nothing from the folder and sends nothing.
3. Read the report. At the top it says **Passed the file checks**, **Can be used, with warnings** or **Cannot be used yet**. Each problem comes with a line that begins with “What to do”.
4. Press **Use a model folder already on this Mac** and choose the same folder. The app asks the model for a test answer.
5. When it says **Ready**, press **Use this model**.

The app doesn’t copy the folder. Leave it where it is, or the app won’t find the model anymore. **Remove from list** makes the app forget the folder and deletes nothing in it.

## Get your first answer

1. Close Preferences. The line with the name of the model should end with “On this Mac”.
2. Click the field **Ask anything or describe what you want to make…** and type a question, for example: “Explain in three sentences what a tide is.”
3. Press **Send**. The first answer takes longer, because the model has to be loaded into memory.
4. To see that the answer comes from your Mac, turn off Wi-Fi and ask something else.

A small model makes more mistakes than a large one, and both sound sure of themselves. Check what matters.

[What to try next: an example with a document](page:tour)

## If something stops

| What you see | What to do |
| --- | --- |
| **No AI model chosen** | Open **Preferences**, then **Model**, and press **Use this model** next to a model that is **Ready**. |
| “Could not check recommendations” | The app didn’t reach Hugging Face. Check your internet connection and press **Retry check**. A model folder on your Mac works without the internet. |
| “A fresh download needs …” or “Not enough free disk space” | Free up the space it names, or choose a smaller model. |
| **Paused** or “The connection kept dropping” | Press **Resume**. What was already downloaded is kept. |
| A file “does not match the checksum” | The app has removed that file. Press **Resume**. If it happens again, choose another model. |
| **Failed** after the download | Close other apps and press **Check again**. If it fails again, the model may need too much memory. Choose a smaller one. |
| A line about “GB of free memory” | Your model is all right, but too little memory is free right now. The line says how much is needed and how much there is. [What helps](page:help#it-says-that-a-model-needs-more-memory) |
| **Cannot be used yet**, with a format such as GGUF | The app can’t run this format. Look for an MLX version of the same model. |
| **Cannot be used yet**, with missing or damaged files | Download these files again from the page of the model and put them into the same folder. |

Something else? [Help](page:help) has more answers.

::claims model-hub model-check no-model-code
