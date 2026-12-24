---
title: GPU memory and PerfLimiter
description: What a limit for GPU memory changes for an AI model, with an example in sample numbers, and what PerfLimiter has to do with DENBOX AI.
claims: memory-estimate free-memory plan-perflimiter
---
# GPU memory and PerfLimiter

::lead You don’t need PerfLimiter to use DENBOX AI. This page is for you if you already use it, or if a large model should leave more memory for your other apps.

## What PerfLimiter does

PerfLimiter is a separate, free app for Macs. It comes from the same project as DENBOX AI. Among other things it can set how much memory the graphics part of your Mac, the GPU, may use. An AI model runs there, so this limit matters for large models.

- **It is an upper limit.** It sets no memory aside, and it doesn’t make memory faster.
- **Without it, macOS decides.** That is fine for most people.
- **It has been tried on one Mac only,** with 48 GB. It uses a setting that Apple doesn’t document, so an update of macOS can remove it. The guide of PerfLimiter says that nobody has yet filled a higher limit with a model.
- **Apple has not notarized it either.** So macOS blocks its first start too. Its guide shows how to check the file and what to do then. Only go on if you trust where it comes from.

- [Website of PerfLimiter](https://openiteration.github.io/PerfLimiter/)
- [Its guide to GPU memory](https://openiteration.github.io/PerfLimiter/guide.html#ai-memory)

## An example with sample numbers

You have a Mac with 48 GB and edit video while a model answers. So you set GPU memory to 20 GB in PerfLimiter. Does the model still fit?

::ceiling

With 20 GB, the model fits only as long as the conversation stays short. You then have two ways out: begin a new chat sooner, or raise the limit to 24 GB. The second way leaves 4 GB less for everything else.

## After you change the limit

A program learns the limit when it starts. A model that is already running keeps the old one.

1. Change the limit in PerfLimiter.
2. Quit DENBOX AI and open it again. Do the same with other AI apps that are open.
3. Ask your question again.

PerfLimiter shows which AI apps were opened before the change. It doesn’t quit them. To give the decision back to macOS, choose **Auto** there.

## What is connected, and what is not

**DENBOX AI 0.16.4 doesn’t know this limit.** For a download it plans with 80% of your Mac’s memory, and before an answer it looks at how much memory is free, not at your limit. In the example it offers the model in every case, also where it is tight. A higher limit doesn’t make it offer larger models either. You have to compare the numbers yourself.

::claims plan-perflimiter

**This website doesn’t know it either.** No website can read or change the memory settings of your Mac. The numbers above are samples, and in the [calculator](page:fit) you type your own.
