---
title: Tour
description: Three short examples of DENBOX AI at work: choosing a model, finding a passage in a document and approving an action.
claims: memory-estimate model-hub knowledge computer-use browse no-model-code
toc: yes
---
# A short tour

::lead Three situations, step by step. The people and documents in them are made up. The words in bold are the ones you see in the app.

## Choose a model that fits

Mara opens the app for the first time. It has no AI model yet, so it can’t answer anything. The start screen offers three ways: a recommended model, a list to browse, or a cloud service.

1. She looks at **Recommended local AI**. The app has read how much memory her Mac has and suggests one model for it.
2. Next to the model she sees the download size, the memory it is estimated to need, and its license.
3. She presses **Download and set up**. She can pause the download and continue later.
4. The app compares every file with the checksum its publisher lists. Then it asks the model a test question.
5. Now she can chat, also without an internet connection.

:::note
**If a model is too big**, the app says so and names both numbers: the memory the model needs and the memory the Mac has. A smaller model is the better choice then.
:::

::claims model-hub memory-estimate no-model-code

[More about choosing a model](page:models)

## Find a passage in your documents

Jon has a 40-page rental contract and one question: how early must he give notice?

1. He opens **Preferences**, then **Knowledge**, and adds the PDF. The app makes a copy for itself. The original isn’t changed.
2. In the chat he switches on **Knowledge** below the message box and asks his question.
3. The answer carries small numbers. Under it, **Sources** lists the file and the page for each number.
4. He opens the page and reads the sentence himself.

If the contract said nothing about it, the answer would tell him so.

:::note
**Always look at the source for something that matters.** The app checks that numbers and quotations really appear in the passage. It can’t check whether the answer understood the passage correctly.
:::

::claims knowledge attachments scanned-text

## Approve an action on your Mac

Lea wants to add a note in another app and lets DENBOX AI do it.

1. She chooses **Task in Mac apps** for this one message and writes what she wants. A normal message never starts this.
2. The app asks whether it may use the other app at all. Then it reads the buttons and fields there and proposes a step, for example to press “New note”.
3. A question appears with the exact button and the exact text. Nothing has happened yet.
4. She approves it, or she says no. If she says no, the app doesn’t look for a way around it.
5. At the end the app shows a list of what was done, what was refused and what it couldn’t confirm.

She can press Stop at any time, or Control-Option-Command-period from any app.

:::note
**This part is a preview.** It has been tried in a few apps only, and it needs two macOS permissions. Leave them off if you don’t want to use it. Everything else keeps working.
:::

::claims computer-use browse coding-agent

[Which permissions the app asks for](page:permissions)
