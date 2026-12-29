---
title: GPU memory and PerfLimiter
description: What a limit for GPU memory changes for an AI model, with an example in sample numbers, and what PerfLimiter has to do with DENBOX AI.
claims: memory-estimate free-memory perflimiter
---
# GPU memory and PerfLimiter

::lead You don’t need PerfLimiter to use DENBOX AI. This page is for you if you already use it, or if a large model should leave more memory for your other apps.

::mac-note

## An example with sample numbers

You have a Mac with 48 GB and edit video while a model answers. So you set GPU memory to 20 GB in PerfLimiter. Does the model still fit?

::ceiling

**Tight** means that the lower number stays within the limit and the higher one doesn’t. A token is a piece of a word: 8,192 tokens are several thousand words.

With 20 GB, the model fits only as long as the conversation stays short. You then have two ways out: begin a new chat sooner, or raise the limit to 24 GB. The second way leaves 4 GB less for everything else. [Try your own numbers](page:fit)

## What PerfLimiter does

PerfLimiter is a separate, free app for Macs. It comes from the same project as DENBOX AI. Among other things it can set how much memory the graphics part of your Mac, the GPU, may use. An AI model runs there, so this limit matters for large models.

- **It is an upper limit.** It sets no memory aside, and it doesn’t make memory faster.
- **Without it, macOS decides.** That is fine for most people.
- **It has been tried on one Mac only,** with 48 GB. It uses a setting that Apple doesn’t document, so an update of macOS can remove it. The guide of PerfLimiter says that nobody has yet filled a higher limit with a model.
- **Like DENBOX AI, PerfLimiter is not notarized by Apple, so macOS blocks its first start.** Its guide shows how to check the file and what to do then. Only go on if you trust where it comes from.

On another website: [PerfLimiter](https://openiteration.github.io/PerfLimiter/) and [its guide to GPU memory](https://openiteration.github.io/PerfLimiter/guide.html#ai-memory)

## After you change the limit

A program learns the limit when it starts. In DENBOX AI every answer starts one, so the next answer uses the new limit. Only the model for voice chat can stay loaded with the old one. The page **Performance** then says so and offers **Load it again**. Other AI apps may have to be quit and opened again.

PerfLimiter shows which AI apps were opened before the change. It doesn’t quit them. To give the decision back to macOS, choose **Auto** there.

## What is connected, and what is not

::claims perflimiter

**DENBOX AI can read this limit if you connect it:**

1. Open **Preferences**, then **Performance**, and press **Connect PerfLimiter**.
2. Open the page **Models**. It says which models fit within your limit. At least 4 GB or 10% of the memory stays with macOS, even if your limit is higher.

**Without the connection it plans with 80% of your Mac’s memory.** Then you have to compare the numbers yourself.

**A low limit is not a ban.** The app still lets you download a model that doesn’t fit within it, because you can raise the limit again. Before an answer it looks at how much memory is free, not at your limit. In the example it offers the model, also where it is tight.

**This website doesn’t know your limit.** No website can read or change the memory settings of your Mac. The numbers above are samples, and in the [calculator](page:fit) you type your own.
