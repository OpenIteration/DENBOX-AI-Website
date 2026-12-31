---
title: Will it run on your Mac?
description: A calculator for the memory an AI model needs, with every part of the estimate, and a table of usual cases for Macs from 8 to 64 GB.
claims: free-memory memory-estimate perflimiter
---
# Will it run on your Mac?

::lead A model has to fit into the memory of your Mac, next to macOS and your other apps. Here you see what it needs before you download it.

::calculator

::mac-note

## Usual cases

The first number is what a model needs at least, the second is what the app plans with. “16 GB+” below it is the memory of the smallest Mac on which the app offers the model and at least 8 GB stay for macOS and your other apps. Those 8 GB are our own choice, because nobody has tried a Mac with less than 48 GB.

::cases

## Find out how much memory you have

Open the Apple menu in the top left corner and choose **About This Mac**. The line **Memory** shows a number such as 16 GB. You can’t add memory to a Mac with Apple silicon later, so this number is your limit.

How much of it is free changes all the time. The app **Activity Monitor**, which comes with every Mac, shows under **Memory** what your apps use.

## How the estimate is made

The app estimates the memory like this:

1. Take the size of the model’s files and add 8%.
2. Add the space for the conversation. A longer conversation needs more. The app plans for 8,192 tokens, which is several thousand words.
3. Add 1.75 GB for the work itself.
4. Add the space for looking at one picture if the model can read pictures. For Qwen3-VL 4B that is about 1.2 GB.

If the result is more than 80% of your Mac’s memory, the app doesn’t offer the model for download. The rest is needed by macOS and your other apps.

**An example with round numbers.** A model has 4 GB of files, and the conversation needs 1 GB. It reads only text. That makes 4.32 + 1 + 1.75 = 7.07 GB. A Mac with 16 GB allows 12.8 GB, so it fits. A Mac with 8 GB allows 6.4 GB, so it doesn’t.

:::note
**This is an estimate, not a promise.** If many other apps are open, a model that fits on paper can still be slow. Close what you don’t need, or choose a smaller model.
:::

**Before every answer it counts again,** this time with the length of your chat. That much memory has to be free. For a chat of normal length it is about 4 GB with Qwen3 1.7B, about 6 GB with Qwen3-VL 4B and about 8 GB with Qwen3 8B. A task that DENBOX does alone needs about 5 GB with Qwen3 1.7B, 8 GB with Qwen3-VL 4B and 9 GB with Qwen3 8B. A very long chat, voice chat, tasks in Mac apps and legal cases need about 6, 9 and 11 GB. A picture in your message adds to that. That is the memory only: [none of these models is known to manage longer tasks in Mac apps](page:models#which-model-each-task-needs). If less is free, the app doesn’t answer. It says how much it needs, how much is free and what helps.

**With 8 GB in all, don’t count on answers.** macOS may not leave 4 GB free. The need was measured on one Mac with 48 GB only.

::::more Finer points: the range, GGUF, PerfLimiter, pictures and experts
This careful result is the upper end. The lower end leaves out the 8% and counts only 0.2 GB for the work. Most answers need more than that. The app shows the same range as this page, under **Preferences**, then **Models**. After its test on your Mac it knows more and uses what it measured there.

**GGUF models are counted a little differently.** The app adds 15% to the files instead of 8%, and 1.5 GB for the work. It also sets the space for the whole conversation aside at once, usually 32,768 tokens. If that much isn’t free, it takes what the answer needs.

**Two ways to count a gigabyte.** For memory, 1 GB is 1,073,741,824 bytes. For downloads and storage it is 1,000,000,000 bytes, in the app and in macOS too. That is why a download of 4.6 GB counts as 4.3 GB of memory here.

**Do you limit GPU memory with PerfLimiter?** Type your limit into the calculator. This page counts it if it is lower than 80% of your memory. The app can read it from PerfLimiter if you connect it. It then keeps at least 4 GB or 10% of the memory for macOS, so its figure can be higher or lower than the one here. [An example](page:gpu)

**What is counted differently:** each further picture in a message needs as much again, which the numbers here leave out. If the publisher of a model does not state its details, nobody can work out what it needs. The app then plans with at least 25 GB.

**Experts make no difference.** A “mixture of experts” model uses only a part of itself for each word, but all of it has to be in memory.
::::

::claims memory-estimate
