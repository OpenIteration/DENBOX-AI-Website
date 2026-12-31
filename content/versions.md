---
title: Versions and plans
description: What is new in each published version of DENBOX AI, what is under development and not in any download, and what is planned without a date.
claims: no-updates plan-signed windows-preview windows-unsigned windows-updates
toc: yes
---
# Versions and plans

::lead What you can download today comes first, then what each version brought. What we are working on stands below it. That is not in any download.

::today

[How to update the Mac app](page:help#how-do-i-update-the-app). It doesn’t update itself.

## Published versions

These are the versions for the Mac. [The Windows app](#windows) has numbers of its own.

::history

## Windows

::history windows

**You have 0.4.0? Please update to {windows}.** It corrects faults of privacy when something is looked up, and in temporary chats. Otherwise it is 0.4.0. Your chats, files, models and settings stay as they are.

- **Files in a chat.** After a further message, words from a file in the same chat could go into a search without the question that is asked for private things. For answers from Knowledge this could happen at once.
- **Access keys and passwords.** One that stood in a message could go into a search. Now such a search is not made if the app recognizes the key or the password.
- **“Do not go online.”** The app did not understand several ways of saying this. Now it knows more of them, and asks if a message may mean it.
- **Temporary chats.** A task in another program stood in the history on your disk until you left the chat. Now it stays in memory.

**Did you choose “Always” for looking things up?** Then words from private things in such a chat may have reached Wikipedia or Crossref. What was sent can’t be called back. If an access key or a password was in such a message, make a new one where it came from. With “Ask first”, the default, you saw the words before the first search of a message.

**What can still be missed:** a password that nothing clearly calls one, a short random password, usual words, short dates, a word that the model translated or wrote in another way, and an unusual order to stay offline. In a check on the Mac with 48 new sentences, 11 such orders were still missed, for example “No surfing, please”. The file that decides this is the same on Windows. The sure way is **Never**: open **Preferences**, then **Privacy**, and choose it for looking things up.

The corrections were tested by programs, with made-up chats and a made-up search.

It was tested on no real PC and does much less than the Mac app. Its release page says what is missing. [Read the warnings and get the files](page:downloads#dl-windows)

## Under development

This website describes the published versions. What is not finished stands here. It covers the Mac app. It can change or be dropped, and we don’t name dates.

::development

## Later

This needs more than work on the app. We don’t have a date for it either.

::claims plan-signed

## Have a wish?

Write it on the [issues page on GitHub](https://github.com/OpenIteration/DENBOX-AI/issues). It is public, so don’t post anything private there.
