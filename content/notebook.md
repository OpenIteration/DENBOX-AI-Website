---
title: Notebook
description: What we measured in DENBOX AI, on which Mac, with which limits, and what we have not measured yet.
toc: yes
---
# Notebook

::lead What we measured, how, and where the limits are. All numbers come from one Mac: an M4 Max with 48 GB of memory and macOS 27. Your Mac will give other numbers.

## 14 December 2026: how fast two small models answer

We downloaded two models with the app, let each write a longer answer and noted speed and memory. A token is a piece of a word.

::claims speed-models

The app had estimated 5.3 GB and 2.9 GB for them. So the estimate was too high for both, which is the safer side to be wrong on.

## 15 December 2026: how long the app takes to open

::claims speed-start issue-idle

## 15 December 2026: how quickly Stop works

If the app works in another app for you, Stop has to work at once. We pressed Stop while a step was under way, again and again, and measured the time.

::claims speed-stop

## 15 December 2026: searching a long document

::claims speed-knowledge

## What we don’t know yet

- How the app runs on Macs with 8, 16 or 24 GB of memory
- How it runs on macOS 14, 15 and 26
- How well it finds things in hundreds of documents
- How good the answers of different models are
- How well computer use works in most real apps

## A known problem

::claims issue-voice-stop

## Where the records are

The [benchmarks](https://github.com/OpenIteration/DENBOX-AI/blob/v0.16.0/docs/BENCHMARKS.md), the [test list](https://github.com/OpenIteration/DENBOX-AI/blob/v0.16.0/docs/TEST_MATRIX.md) and the [known issues](https://github.com/OpenIteration/DENBOX-AI/blob/v0.16.0/docs/KNOWN_ISSUES.md) are kept with the source of the app. They are written for developers.
