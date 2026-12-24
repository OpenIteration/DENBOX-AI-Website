---
title: Will it run on your Mac?
description: A calculator for the memory an AI model needs, with every part of the estimate, and a table of usual cases for Macs from 8 to 64 GB.
claims: free-memory memory-estimate
---
# Will it run on your Mac?

::lead A model has to fit into the memory of your Mac, next to macOS and your other apps. Here you see what it needs before you download it.

::calculator

## Usual cases

The first number is what a model needs at least, the second is what the app plans for. The Mac below it is the smallest one on which the app offers the model and at least 8 GB stay for macOS and your other apps. Those 8 GB are our own choice, because nobody has tried a Mac with less than 48 GB.

::cases

## Find out how much memory you have

Open the Apple menu in the top left corner and choose **About This Mac**. The line **Memory** shows a number such as 16 GB. You can’t add memory to a Mac with Apple silicon later, so this number is your limit.

How much of it is free changes all the time. The app **Activity Monitor**, which comes with every Mac, shows under **Memory** what your apps use.

## How the estimate is made

The app estimates the memory like this:

1. Take the size of the model’s files and add 8%.
2. Add the space for the conversation. A longer conversation needs more. The app plans for 8,192 tokens, which is several thousand words.
3. Add 1.75 GB for the work itself.
4. Add 1.3 GB for one picture if the model can read pictures.

If the result is more than 80% of your Mac’s memory, the app doesn’t offer the model for download. The rest is needed by macOS and your other apps.

**Before every answer it counts again,** this time with the length of your chat. That much memory has to be free. For a chat of normal length it is about 4 GB with Qwen3 1.7B, and about 8 GB with Qwen3-VL 4B or Qwen3 8B. A long chat, voice chat, tasks in Mac apps and legal cases need about 6 GB with the first one and 11 GB with the other two. That is the memory only: [none of these models is known to manage tasks in Mac apps](page:tour#choose-a-model). If less is free, the app doesn’t answer. It says how much it needs, how much is free and what helps.

**With 8 GB in all, don’t count on answers.** macOS may not leave 4 GB free. The need was measured on one Mac with 48 GB only.

This careful result is the upper end on this page. The lower end leaves out the 8% and counts only 0.6 GB for the work. That is the least we measured, on one Mac with small models. Most answers needed more. So the app shows one number, and this page shows a range.

**An example with round numbers.** A model has 4 GB of files, and the conversation needs 1 GB. It reads only text. That makes 4.32 + 1 + 1.75 = 7.07 GB. A Mac with 16 GB allows 12.8 GB, so it fits. A Mac with 8 GB allows 6.4 GB, so it doesn’t.

:::note
**This is an estimate, not a promise.** If many other apps are open, a model that fits on paper can still be slow. Close what you don’t need, or choose a smaller model.
:::

**Two ways to count a gigabyte.** For memory and in the app, 1 GB is 1,073,741,824 bytes. Many websites, and our list of models, count 1 GB as 1,000,000,000 bytes. That is why a download of 4.6 GB appears in the app as 4.3 GB.

**Do you limit GPU memory with PerfLimiter?** Then the smaller number counts: your limit, or 80% of the memory. [An example](page:gpu)

**What is counted differently:** each further picture in a message adds 1.3 GB, which the numbers here leave out. If the publisher of a model does not state its details, nobody can work out what it needs. The app then plans with at least 25 GB.

**Experts make no difference.** A “mixture of experts” model uses only a part of itself for each word, but all of it has to be in memory.

::claims plan-fit
