---
title: Choose a model
description: How to pick an AI model that fits your Mac: ten models to compare by use, size, format and license, and what the app suggests.
claims: model-hub free-memory model-check no-model-code
toc: yes
---
# Choose a model that fits your Mac

::lead The model is the part that writes the answers. You choose it yourself, and the most important question is how much memory your Mac has.

::actions [Will it run on your Mac?](page:fit) | [Compare ten models](#compare-models)

## Models the app recommends

The app shows these in **Preferences**, then **Model**. The numbers come from its source, version 0.16.4.

| Model | Download | Suggested for |
| --- | --- | --- |
| Qwen3 1.7B, text only | 1.0 GB | Macs with 8 GB of memory, but see below |
| Qwen3-VL 4B, text and pictures | 3.1 GB | 16 GB or more |
| Qwen3 8B, text only | 4.6 GB | 24 GB or more |

Larger models often give better answers, but they answer more slowly and need more memory. Start with the recommended one. You can add another later and compare them.

:::note
**A suggestion is not a promise.** Before an answer, about 4 GB of memory have to be free for Qwen3 1.7B, and about 8 GB for the other two. On a Mac with 8 GB, macOS may not leave enough. All tests so far were made on one Mac with 48 GB. [How much is enough](page:fit)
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
- **MLX** is the format this version of the app uses. It is made for Apple silicon.
- **GGUF** is another common format. The app can recognize it, but not run it yet.

## Use a model you already have

If you have a model folder in the MLX format, you don’t need to download it again. In the app, open **Preferences**, then **Model**. **Check a model folder…** tells you whether it works and what is missing. The app uses the folder where it is and doesn’t copy it. [Step by step](page:start#use-a-model-folder-you-already-have)

::claims model-check no-model-code plan-gguf plan-servers plan-perflimiter

## Licenses

Every model has a license from its publisher. Some don’t allow commercial use. The app shows the license before you download. Read it if you use the model for work.
