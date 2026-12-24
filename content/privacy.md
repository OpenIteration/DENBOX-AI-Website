---
title: Privacy in the app
description: What DENBOX AI keeps on your Mac, what goes online and when, and which permissions it needs.
claims: local-chat network cloud not-encrypted keychain diagnostics remove-data legal knowledge no-full-disk
toc: yes
---
# Privacy in the app

::lead Your chats and files stay on your Mac unless you choose otherwise. This page says what the app keeps, and in which cases it goes online. [The website has its own page](page:web).

## What stays on your Mac

Your chats, notes, attached files, knowledge documents and cases are stored in a folder on your Mac. A model on your Mac reads and answers your messages. You don’t need an account.

The app doesn’t add its own encryption to this folder. FileVault, which is part of macOS, protects it while your Mac is off. You find FileVault in **System Settings**, under **Privacy & Security**.

Other people who can use your user account on this Mac can also read the folder.

## What goes online, and when

| You do this | Who is contacted | What is sent |
| --- | --- | --- |
| Open the Model page in Preferences, or the first start screen | Hugging Face | A request for model information. No chats or files |
| Search for or download a model | Hugging Face | Your search words, or a request for the model’s files |
| Ask for a web search | Wikipedia and Crossref | The words you search for |
| Approve a web page | That website | The address of the page |
| Schedule a web search | Wikipedia and Crossref | The words, each time it runs |
| Let the app work on a website | That website, and whatever its pages load | What you approve there. The window opens without your sign-ins |
| Look up a US regulation in a legal case | eCFR and the Federal Register | The number of the regulation, or your search words. This is off until you switch it on for the case. The app stops a search with names or places it knows from your documents, but not every one. Never type names, birth dates, file numbers or phone numbers into such a search |
| Let the coding agent use a tool you connected | The service you chose | What the agent sends. You see it before each call |
| Use Pull or Push in a code project | The server of that project | Your code changes |
| Choose a cloud model | Hugging Face and the provider you picked | See below |

Each of these services sees your internet address, as every website does. If you saved a Hugging Face access token, it goes along when you search for or download a model. Commands you type in the app’s terminal can contact anything you tell them to.

**Did a model make a page for you in a chat, with version 0.16.0 or 0.16.1?** Such a page could send out what was written in it or typed into it. [What to do](page:help#i-still-have-an-older-version)

## Cloud models

Cloud models are off at first. To use one, you have to tick a consent box, add your own Hugging Face access token and pick a model.

From then on, this goes to that provider with every message:

- your message
- up to eight earlier messages of the same chat that you asked a cloud model, with its answers
- the instructions for the chat, the assistant or the skill
- the notes you saved for the app to remember

The provider’s own privacy rules apply, and it may charge you.

**The rest stays on your Mac.** That is files and pictures, answers of models on your Mac, legal cases, answers from Knowledge, reports of the agent, and what you spoke in voice chat. The app refuses to send a message with a file, and says why. If it leaves out earlier messages, the answer says how many.

**The app can’t recognize everything.** Private text that you type or paste yourself is sent. So is a note you saved from a private answer. If you want to be sure, use a new chat for a cloud model.

**Did you use a cloud model with version 0.16.0?** That version could send more, also from legal cases and from your documents. [What to do](page:help#i-still-have-an-older-version)

**Notes you saved are sent too.** Open **Preferences**, then **Memory**. Clear the box next to a note with private content, or delete the note, before you use a cloud model. A note that belongs to one project is used only in the chats of that project, and a temporary chat uses no notes at all.

The instructions of a chat stay with that chat. A new chat starts without any, except when you start it with an assistant. Then the instructions of the assistant are sent.

The app never switches to the cloud by itself.

## Passwords and tokens

They are kept in the macOS Keychain, not in the app’s own files. They are not part of a backup.

## Diagnostic reports

If something goes wrong, you can save a report. It contains no chats or files, and the app removes passwords, tokens, e-mail addresses and personal folder names. It is saved on your Mac and sent to nobody. Read it before you give it to someone.

## Remove your data

Open **Preferences**, then **Privacy**, and choose **Remove data from this Mac…**. You tick what should go. It moves to the Trash, so nothing is gone until you empty the Trash.

Dragging the app to the Trash doesn’t remove your chats and files. That way you can install it again and continue.

Passwords and tokens in the Keychain stay in both cases. Remove your connections and the Hugging Face token in Preferences first, or delete them later in the Keychain Access app.

## Permissions

Chatting and working with documents needs no special permission. macOS asks you itself if a feature needs one, and you can say no. The app never asks for Full Disk Access, the camera or notifications. [All permissions and what they are for](page:permissions)

## This website

The website is something else and has [a privacy page of its own](page:web).

## Questions

Ask on the [issues page on GitHub](https://github.com/OpenIteration/DENBOX-AI/issues). It is public, so don’t post anything private there.
