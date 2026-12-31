---
title: Choose a model
description: How to pick an AI model that fits your Mac: ten models to compare by use, size, format and license, and what the app suggests.
claims: first-message model-hub free-memory model-check no-model-code tools
toc: yes
---
# Choose a model that fits your Mac

::lead The model is the part that writes the answers. The app picks one that fits, or you choose. What matters most is the memory of your Mac.

::actions [Will it run on your Mac?](page:fit) | [Compare ten models](#compare-models)

::mac-note

## Models the app recommends

If the app has no model, your first message starts the download of Qwen3 1.7B or Qwen3-VL 4B, whichever runs better on your Mac. It says so before you send. It never takes Qwen3 8B by itself, because we have not run it ourselves yet. [How it works](page:start#just-write)

You find all three in **Preferences**, then **Models**. The numbers come from the app’s source, version {mac}.

::ladder

Larger models often give better answers, but they answer more slowly and need more memory. Start with the one the app picks. You can add another later and compare them.

:::note
**A suggestion is not a promise.** Before an answer, about 4 GB of memory have to be free for Qwen3 1.7B, about 6 GB for Qwen3-VL 4B and about 8 GB for Qwen3 8B. On a Mac with 8 GB, macOS may not leave enough. All tests so far were made on one Mac with 48 GB. [How much is enough](page:fit)
:::

::screenshot models

## Compare models

Ten public models and what we know about each. “Tested” means that the app’s own records show it answering. “Yes, not tested” means that only its publisher says so. What nobody has checked says so.

::models

## Which model each task needs

Most tasks work with any model on your Mac. Some need one that can also read pictures.

| You want to | Model you need |
| --- | --- |
| Chat, or ask about a text, PDF or Office file | Any model on your Mac |
| Get answers from your documents, with the page | Any model on your Mac. The app refuses cloud models here |
| Ask about a picture | A model on your Mac that reads text and pictures |
| Let the app work in a project folder | A model on your Mac that passed the app’s test for tools |
| Do a small task in one Mac app, in the panel **Computer use** | Qwen3-VL 4B. We tried it in Calculator, TextEdit and a made-up app |
| Let the app work in other Mac apps or on the web | One that passed the test for such tasks. So far we can’t recommend any |
| Let DENBOX do a task alone | A model that the app runs itself on your Mac and that passed the app’s test for tools |

Under **Preferences**, then **Models**, the app shows next to each model what it passed in a test on your Mac: text, pictures, data and tools. A small model makes more mistakes than a large one.

**Don’t expect long tasks in other Mac apps, or any on the web, from the recommended models.** The app starts such a task only with a model that passed a test for them. There are two tests, both with made-up windows:

- **For working freely**, Qwen3-VL 4B failed our test for such tasks in all 25 rounds. Most of the time it wrote about the step instead of doing it.
- **For the panel Computer use**, where a plan comes first and each step is one checked command, it did twelve of twelve small tasks each time we tried. How it does in large, crowded windows of real apps is not known.

The other two models are not known to pass either test.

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
