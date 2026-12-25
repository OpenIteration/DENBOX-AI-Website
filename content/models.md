---
title: Choose a model
description: How to pick an AI model that fits your Mac: ten models to compare by use, size, format and license, and what the app suggests.
claims: first-message model-hub free-memory model-check no-model-code
toc: yes
---
# Choose a model that fits your Mac

::lead The model is the part that writes the answers. The app picks one that fits, or you choose. What matters most is the memory of your Mac.

::actions [Will it run on your Mac?](page:fit) | [Compare ten models](#compare-models)

::mac-note

## Models the app recommends

If the app has no model, your first message starts the download of Qwen3 1.7B or Qwen3-VL 4B, whichever runs better on your Mac. It says so before you send. It never takes Qwen3 8B by itself, because we have not run it ourselves yet. [How it works](page:start#just-write)

You find all three in **Preferences**, then **Models**. The numbers come from the app’s source, version 0.17.1.

| Model | Download | Suggested for |
| --- | --- | --- |
| Qwen3 1.7B, text only | 1.0 GB | Macs with 8 GB of memory, but see below |
| Qwen3-VL 4B, text and pictures | 3.1 GB | 16 GB or more |
| Qwen3 8B, text only | 4.6 GB | 24 GB or more |

Larger models often give better answers, but they answer more slowly and need more memory. Start with the one the app picks. You can add another later and compare them.

:::note
**A suggestion is not a promise.** Before an answer, about 4 GB of memory have to be free for Qwen3 1.7B, about 6 GB for Qwen3-VL 4B and about 8 GB for Qwen3 8B. On a Mac with 8 GB, macOS may not leave enough. All tests so far were made on one Mac with 48 GB. [How much is enough](page:fit)
:::

:::note
**For chatting, not for tasks in other Mac apps or on the web.** Two of these models read text only. Qwen3-VL 4B reads pictures too, but it failed our test for such tasks in all 25 rounds. We can’t recommend a model for them yet.
:::

::screenshot models

## Compare models

Ten public models and what we know about each. “Tested” means that the app’s own records show it answering. “Yes, not tested” means that only its publisher says so. What nobody has checked is marked as not known.

::models

## Names and formats

- **4-bit** means that the model was compressed. It needs less memory and answers a little less precisely.
- **B** stands for billions of parameters. More parameters need more memory.
- **MLX** is a format made for Apple silicon. The three models that the app recommends come in it.
- **GGUF** is another common format. The app runs it too, but on our own Mac we have tried it with one very small model only.

## Use a model you already have

If you have a model folder in the MLX format or a GGUF file, you don’t need to download it again. In the app, open **Preferences**, then **Models**. **Check a model folder…** tells you whether it works and what is missing. The app uses it where it is and doesn’t copy it. [Step by step](page:start#use-a-model-folder-you-already-have)

::claims model-check no-model-code gguf servers

## Licenses

Every model has a license from its publisher. Some don’t allow commercial use, so read it if you use the model for work. If you choose a model yourself, the app shows its license before the download. The two models it takes by itself, Qwen3 1.7B and Qwen3-VL 4B, are under the Apache License 2.0.
