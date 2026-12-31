---
title: Which computers it runs on
description: Which Macs, macOS versions and AI models work with DENBOX AI, what the Windows preview needs, and what has not been tested.
claims: requirements free-memory space model-hub gguf servers windows-preview windows-unsigned windows-needs
toc: yes
---
# Will it work on my Mac?

::lead You need a Mac with Apple silicon and macOS 14 or later. Macs with an Intel processor can’t run it. It also doesn’t run on iPhone, iPad or Android. For PCs there is an [early preview](#windows).

:::sides
Mac with Apple silicon | Yes, with macOS 14 or later | [Which models fit](page:fit)
Mac with an Intel processor | No
PC with Windows 11, Intel or AMD | [Early preview](#windows), does much less
iPhone, iPad, Android | No
:::

## Find out which Mac you have

1. Open the Apple menu in the top left corner of the screen.
2. Choose **About This Mac**.
3. Look at **Chip**. If it says Apple M1 or any later M number, your Mac has Apple silicon. If you see **Processor** and the word Intel, the app won’t run.
4. Look at **macOS**. The number has to be 14 or higher.
5. Remember the number next to **Memory**. You need it to [see which models fit](page:fit).

## What you need

| What | At least | Good to know |
| --- | --- | --- |
| Chip | Apple M1 | Faster chips answer faster |
| macOS | 14 | Really used only on macOS 27 |
| Memory | No fixed number, it depends on the model | With 8 GB, don’t count on answers |
| Free disk space | About 1.1 GB for the app | A model takes {models} more, and its download has to leave 6 GB free |
| Internet | To download the app and a model | Not needed for chatting after that |

[See which models fit](page:fit), or [get the Mac app](page:downloads).

### How much memory is enough?

Before every answer the app works out what the chosen model needs, and that much has to be free. For a chat of normal length that is:

- about 4 GB with Qwen3 1.7B
- about 6 GB with Qwen3-VL 4B
- about 8 GB with Qwen3 8B

A long chat needs more. With 8 GB in all, macOS may not leave enough free even for the smallest one.

## What has been tested

:::sides
Used by us | One Mac: M4 Max, 48 GB of memory, macOS 27
Automatic check only | macOS 15: it started the app and asked its engine for GGUF models a few easy questions. Nobody has used the app there
Not tested | macOS 14 and 26 | Macs with 8, 16, 24 or 32 GB of memory | Any other Apple chip | A Mac that was set up for a new user
:::

The app is built to work there, but nobody has confirmed it. If you try it, [your report helps](page:help#report-a-problem).

## AI models

**Preview** means that it is in the download, but only partly tested, or that it needs something the download does not contain.

| Kind | Works? | Remark |
| --- | --- | --- |
| MLX models with safetensors files | Yes, most | The app checks each model before the download |
| Models that need their own program code | No | The app refuses to run it, for your safety |
| Models with an approval form on Hugging Face | No, not from the app | Its publisher has to give you access first |
| GGUF models | Preview | On our own Mac tried with one very small model only |
| Models running in Ollama or LM Studio | Preview | Off until you connect the program. Never tried with the real ones |
| Cloud models from Hugging Face | Preview | Off at first. The app asks before each answer. Not tried from start to finish |

## Files you can attach

| Kind | Works? | Remark |
| --- | --- | --- |
| PDF, Word, Excel, PowerPoint, text | Yes | Up to 18,000 characters of each document |
| Scanned PDF | Preview | Text is recognized, in a chat on up to 20 scanned pages of a file, in Knowledge and legal cases on up to 60. Single letters and digits can be wrong |
| Pictures | Yes | The model must be able to read pictures |
| Sound and video | No, not in this download | It has no decoder and no engine for them |
| Files with a password | No | The app tells you right away |

## Windows

There is an early preview for Windows. It is an app of its own and does much less than the Mac app. What stands above is about the Mac.

| What | The Windows preview |
| --- | --- |
| Windows | Windows 11, 64 bit. Not in S mode |
| Processor | Intel or AMD, 64 bit. Not made for ARM (Snapdragon) |
| Memory | 8 GB should be enough for the two smaller of its three models. Not tried |
| For Computer use | As a rule the largest of its models, so about 12 GB of memory |
| Free disk space | 3 to 6 GB, with a model |
| Smart App Control | It blocks the app, because the files are not signed. Leave it on |
| Tested on | GitHub’s Windows Server 2025, and no real PC |

[Read the warnings and get the files](page:downloads#dl-windows). Files called DENBOX AI for Windows from anywhere else are not from us.
