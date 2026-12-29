---
title: Notebook: what was measured
description: Five experiments with DENBOX AI, each with its date, method, Mac, limits and public record. Open questions stand apart, without numbers.
toc: yes
---
# Notebook

::lead What we tried, how, and what came out. Every number here is in the public source of the app. All of them come from one Mac, so yours will give others.

::fine Everything here was measured with the Mac app on one Mac: M4 Max, 48 GB of memory, macOS 27.2.1. There are no measurements of [the Windows app](page:downloads#dl-windows). Each experiment names the version it was made with, and most were not repeated for {mac}.

[Estimate what a model needs on your Mac](page:fit)

## How fast do two small models answer?

::experiment models

## How long does the app take to open?

::experiment start

## What does the app use when it does nothing?

::experiment idle

## How quickly does Stop work?

::experiment stop

## Does it find the right place in a document?

::experiment knowledge

## Questions we haven’t measured

These are ideas, not results. That is why there are no numbers here, and we don’t know when we will get to them.

- **Smaller Macs.** How does the app run with 8, 16, 24 or 32 GB of memory? For this we need such Macs.
- **Older systems.** Does everything work on macOS 14, 15 and 26?
- **Better answers.** Which model answers which kind of question better? We would need the same questions for every model, and people who judge the answers without knowing the model.
- **Smaller files.** How much does an answer lose when a model is compressed more strongly?
- **Many documents.** Does Knowledge still find the right place in hundreds of documents?
- **Long conversations.** How close is our [memory estimate](page:fit) when a conversation gets very long?
- **A limit for GPU memory.** What happens when a model comes close to [a limit set in PerfLimiter](page:gpu)?
- **Real apps.** How often does computer use reach its goal in the apps people use every day?

## Where the records are

The [benchmarks](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/docs/BENCHMARKS.md), the [test list](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/docs/TEST_MATRIX.md) and the [known issues](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/docs/KNOWN_ISSUES.md) are kept with the source of the app. They are written for developers.
