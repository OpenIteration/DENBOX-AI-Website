---
title: Get started: from first start to first answer
description: From the first start to the first answer: how the app gets an AI model with your first message, how to use a model you already have, and what to do if something stops.
claims: requirements free-memory unsigned first-message model-hub model-check no-model-code local-chat
toc: yes
---
# Get started

::lead DENBOX AI is open. This page takes you from there to your first answer. The words in bold are the ones you see in the app, version {mac}.

::fine Not installed yet? [Download the Mac preview](page:downloads#dl-preview). It is not signed or notarized by Apple, so read the warning there first.

::actions [Your first message](#just-write) | [Use a model folder you have](#use-a-model-folder-you-already-have)

::mac-note

## Before you begin

- You need a Mac with an Apple chip (M1 or later) and macOS 14 or later. [Check yours](page:compatibility#find-out-which-mac-you-have).
- You need enough free memory for each answer, about 4 GB with the smallest recommended model and up to 8 GB with the others. With 8 GB in all, that may not be enough. [How much is enough](page:fit).
- The app is a developer preview. It is not signed with an Apple Developer ID and not notarized by Apple. [Read what that means and how to open it](page:downloads#why-macos-stops-this-app).
- You need free disk space: about 1.1 GB for the app and {models} for a model, depending on the model. Every model download, by itself or by a button, has to leave 6 GB free. For Qwen3 1.7B that is about 7 GB of free space, for Qwen3-VL 4B about 9 GB.
- You need the internet to download the model. After that, chatting works without it.

## Just write

The app needs an AI model for its answers, and none is included. You don’t have to look for one: just write.

:::flow A drawing of the way, not a picture of the app
The line above the message box | Names the model, its size and where it comes from
Your message | You type and press **Send**
Download | Begins when you send
Check | Checksums, then a test answer
Answer | Written on your Mac
:::

1. Look at the line above the message box. It says which model a message would download, how large it is, and that it comes from Hugging Face. The app chose it by the memory, the graphics chip and the free storage of your Mac.
2. Type a question, for example: “Explain in three sentences what a tide is.” Opening the app and typing download nothing.
3. Press **Send**. Now the download starts by itself. Your question stands in the chat, and below it you see how far the download is.
4. Wait. The app compares every file with its published checksum and asks the model for a test answer. Then it answers your question.

The model is free, and you need no account. Nothing of your question goes to Hugging Face.

**Which model is it?** On a Mac with 8 GB of memory it is Qwen3 1.7B, a download of 1.0 GB. From 16 GB on it is usually Qwen3-VL 4B, 3.1 GB, which also reads pictures. If the Mac has fewer than 8 graphics cores or little free storage, the app takes the smaller one. This is a careful rule. We tried these models on one Mac only. Do you want the other one? [Get it from the catalogue by its name](page:help#set-up-a-model).

### Stop it, or wait

- **Pause** holds the download until you press **Go on**, also after a restart.
- **Cancel** ends it. After that nothing is downloaded by itself anymore, not for this question, not for the next ones and not after a restart. Only the button starts a download again.

### When it doesn’t start by itself

The line above the message box then says why. This is so:

- over a phone’s hotspot or another connection that macOS calls expensive, and in Low Data Mode
- with too little free memory
- with too little free storage. Your question waits, and the download starts as soon as there is room
- in a temporary chat
- in safe mode
- after you pressed **Cancel**, discarded the download or deleted your only model
- if a model is already on your Mac and only has to be chosen, or the chosen one is out of reach

### Decide first

You can also start with the button above the message box. **Download and start chatting** names the size and gets the same model. **More choices** shows other models with their size, memory and license, and lets you use a model you already have. [Ten models compared](page:models#compare-models)

## Use a model folder you already have

Choose this if a model is already on your Mac. A folder in the MLX format has to hold the file `config.json` and at least one file that ends in `.safetensors`. A model in the GGUF format is a single file that ends in `.gguf`, or several parts of one in the same folder.

1. Open **Preferences**, then **Models**.
2. Press **Check a model folder…** and choose the folder, or the GGUF file. The app only reads it. It runs nothing from the folder and sends nothing.
3. Read the report. At the top it says **Passed the file checks**, **Can be used, with warnings** or **Cannot be used yet**. Each problem comes with a line that begins with “What to do”.
4. Press **Use a model folder already on this Mac** and choose the same again. The app asks the model for a test answer.
5. When it says **Ready**, press **Use this model**.

The app doesn’t copy the model. Leave it where it is, or the app won’t find it anymore. **Remove from list** makes the app forget it and deletes nothing.

Do you use Ollama or LM Studio? You can connect either of them on the same page, and one of its models answers. We have not tried this with the real programs yet.

## See that it runs on your Mac

1. The line with the name of the model should end with “On this Mac”.
2. Turn off Wi-Fi and ask something else. The answer comes all the same.

The first answer takes longer, because the model has to be loaded into memory. A small model makes more mistakes than a large one, and both sound sure of themselves. Check what matters.

[What to try next: an example with a document](page:tour)

## If something stops

| What you see | What to do |
| --- | --- |
| “No connection at the moment.” | Nothing. The download goes on by itself as soon as there is a connection. |
| “The download is paused” | Press **Go on**. What was already downloaded is kept. |
| A line about your phone or Low Data Mode | The app waits for another network and goes on there by itself. If you want it now, press **Go on anyway**. |
| “there is not enough room to start it” | Close other apps. The app looks again every minute. You can also press **Try again** or take a smaller model. |
| “This AI model did not pass its test on this Mac.” | Take the smaller model that the app offers, or close other apps and press **Try again**. |
| A file “does not match the checksum” | The app has removed that file. Press **Go on**. If it happens again, choose another model. |
| **No AI model chosen** | Open **Preferences**, then **Models**, and press **Use this model** next to a model that is **Ready**. |
| A line about “GB of free memory” | Your model is all right, but too little memory is free right now. The line says how much is needed and how much there is. [What helps](page:help#it-says-that-a-model-needs-more-memory) |
| **Cannot be used yet**, with missing or damaged files | Download these files again from the page of the model and put them into the same folder. |

Something else? [Help](page:help) has more answers.

::claims first-message model-hub model-check no-model-code
