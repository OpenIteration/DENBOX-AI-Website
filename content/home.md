---
title: DENBOX AI: private AI on your Mac
description: DENBOX AI is an app for Macs with Apple silicon. The AI model runs on your Mac, so your chats and documents stay there.
claims: local-chat first-message requirements unsigned open-source alone windows-preview windows-unsigned
---
::::opening
# Private AI that runs on your Mac

::lead Chat with an AI model, ask questions about your own documents and get help with everyday work. The model runs on your Mac, so your chats and files stay there.

::actions [Get DENBOX AI](page:downloads) | [Check your Mac first](page:compatibility)

::lamp first

::ready

::fine For Windows 11 there is an early preview. It is not signed, was tested on no real PC and does much less. [About the Windows preview](page:downloads#dl-windows)
::::

:::glance
Runs on: Macs with Apple silicon, macOS 14 or later. Not on iPhone, iPad or Android
Windows: [Early preview](page:downloads#dl-windows) for Windows 11. Not signed, and it does much less
Internet: Needed to download the app and a model, not for chatting
Your data: Stays in a folder on your Mac
State: Developer preview on the Mac, early preview on Windows
Source: Public, [MIT License](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/LICENSE)
:::

## One fact changes. Three documents follow.

**A made-up example of what the Mac app can do.** Eight more people come to a made-up supper on the roof. The invitation, the budget and the slide take the new number, and what is still true stays as it was. [Skip the story](#three-things-you-can-do)

::story

[Try the Moonrise example](page:moonrise), where you review each change before it counts. Or read [more about the 3D example](page:scene).

## Three things you can do

This is in the preview for Mac that you can download today.

:::tasks
### Choose a model that fits
state: model-hub
Every AI model needs memory. The app looks at your Mac and picks one that fits. You see its size before anything is downloaded, and you can choose another one.

[How to choose a model](page:models)

### Find a passage in your documents
state: knowledge
Add your files, then ask a question. The answer names the file and the page, so you can check it yourself.

[See an example](page:tour#find-a-passage-in-your-documents)

### Let it do something, with your approval
state: computer-use
The app can press buttons in other apps for you. It asks before it presses or types, and you can say no. None of the models it recommends is known to manage this yet.

[See how approval works](page:tour#approve-an-action-on-your-mac)
:::

::film

:::scene awake
## Ask in your own words

Write as you would to a person. The answer comes from a model on your Mac. It can be wrong, so check what matters to you.

[Your first message, step by step](page:start)

?mascot ::fine This is {name}, the DENBOX robot. You can [chat with him in the app](page:tour#chat-with-a-companion) too.
?mascot
?mascot ::stills
:::

## Where the project stands

DENBOX AI is a developer preview. The features above and below are in the Mac version you can download today, unless they are marked as planned. The 3D example and the Moonrise example on this website are samples, not the app itself.

::states

:::more What works, and where its limits are
::claims make-something scene alone attachments coding-agent backup gguf plan-signed
:::

:::scene folded
## What stays private

Your messages are answered by a model on your Mac. Nobody else receives them, unless you choose a cloud model, connect another AI program, or ask for something on the web. The app goes online only for things you ask for, such as searching the web. If you send a message before there is a model, the app downloads one. It says so above the message box before you send.

Cloud models exist as an option. They are off until you turn them on. Then the app shows you before each answer of a cloud model what would leave your Mac, and you decide.

[Read what goes online, and when](page:privacy)
:::

## Before you download

This is about the Mac. For Windows, read [what stands beside its files](page:downloads#dl-windows) first.

- You need a Mac with Apple silicon and macOS 14 or later. [Check yours](page:compatibility#find-out-which-mac-you-have).
- Each answer needs free memory, about 4 GB with the smallest recommended model. With 8 GB in all, that may not be enough. [How much your Mac needs](page:fit).
- The current file is not signed or notarized by Apple. [Read what that means](page:downloads#why-macos-stops-this-app).
- No AI model is included. The app downloads one with your first message, or you choose one yourself. [How that works](page:start), and [which ones fit your memory](page:fit).
