---
title: Compatibility
description: Which Macs, macOS versions and AI models work with DENBOX AI, what has been tested, and what has not.
claims: requirements space model-hub plan-gguf plan-servers plan-windows
toc: yes
---
# Will it work on my Mac?

::lead You need a Mac with Apple silicon and macOS 14 or later. Macs with an Intel processor can’t run it.

## Find out which Mac you have

1. Open the Apple menu in the top left corner of the screen.
2. Choose **About This Mac**.
3. Look at **Chip**. If it says Apple M1 or any later M number, your Mac has Apple silicon. If you see **Processor** and the word Intel, the app won’t run.
4. Look at **macOS**. The number has to be 14 or higher.
5. Remember the number next to **Memory**. You need it to [choose a model](page:models).

## What you need

| What | At least | Good to know |
| --- | --- | --- |
| Chip | Apple M1 | Faster chips answer faster |
| macOS | 14 | Only macOS 27 has been tested |
| Memory | 8 GB for the smallest recommended model | 16 GB or more gives you a choice |
| Free disk space | About 1.1 GB for the app | A model takes 1 to 25 GB more |
| Internet | To download the app and a model | Not needed for chatting after that |

## What has been tested

All tests were made on one Mac: an M4 Max with 48 GB of memory and macOS 27.

These have **not** been tested yet:

- macOS 14, 15 and 26
- Macs with 8, 16 or 24 GB of memory
- Any other Apple chip
- A Mac that was set up for a new user

The app is built to work there, but nobody has confirmed it. If you try it, [your report helps](page:help#report-a-problem).

## AI models

| Kind | Works? | Remark |
| --- | --- | --- |
| MLX models with safetensors files | Yes, most | The app checks each model before the download |
| Models that need their own program code | No | The app refuses to run it, for your safety |
| Models with an approval form on Hugging Face | Not from the app | Its publisher has to give you access first |
| GGUF models | Not yet | Planned, no date |
| Models running in Ollama or LM Studio | Not yet | Planned, no date |
| Cloud models from Hugging Face | Preview | Optional and off at first. Not tried from start to finish |

## Files you can attach

| Kind | Works? | Remark |
| --- | --- | --- |
| PDF, Word, Excel, PowerPoint, text | Yes | Up to 18,000 characters of each document |
| Scanned PDF | Preview | Text is recognized, up to 60 pages |
| Pictures | Yes | The model must be able to read pictures |
| Sound and video | Not in this download | It has no engine for them |
| Files with a password | No | The app tells you right away |

## Windows

In development, nothing to download. When there is a version, you’ll find it on the [Downloads page](page:downloads). Files called DENBOX AI for Windows from anywhere else are not from us.
