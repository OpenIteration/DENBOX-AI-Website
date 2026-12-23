---
title: Privacy
description: What DENBOX AI keeps on your Mac, what goes online and when, and what this website records.
claims: local-chat network cloud not-encrypted keychain diagnostics remove-data legal
toc: yes
---
# Privacy

::lead The app and this website are two different things. This page explains both.

## The app

### What stays on your Mac

Your chats, notes, attached files, knowledge documents and cases are stored in a folder on your Mac. A model on your Mac reads and answers your messages. You don’t need an account.

The app doesn’t add its own encryption to this folder. FileVault, which is part of macOS, protects it while your Mac is off. You find FileVault in **System Settings**, under **Privacy & Security**.

Other people who can use your user account on this Mac can also read the folder.

### What goes online, and when

| You do this | Who is contacted | What is sent |
| --- | --- | --- |
| Open the Model page in Preferences, or the first start screen | Hugging Face | A request for model information. No chats or files |
| Download a model | Hugging Face | A request for the model’s files |
| Ask for a web search | Wikipedia and Crossref | The words you search for |
| Approve a web page | That website | The address of the page |
| Schedule a web search | Wikipedia and Crossref | The words, each time it runs |
| Let the app work on a website | That website | What you approve there, like in a browser |
| Look up a law or connect another tool | The service you chose | What your request needs |
| Use Pull or Push in a code project | The server of that project | Your code changes |
| Choose a cloud model | Hugging Face and the provider you picked | See below |

Each of these services sees your internet address, as every website does. Commands you type in the app’s terminal can contact anything you tell them to.

### Cloud models

Cloud models are off at first. To use one, you have to tick a consent box, add your own Hugging Face access token and pick a model.

From then on your message, the recent conversation and the text of attached files are sent to that provider. Pictures are not sent. Use inside legal cases is refused, and so is use with Knowledge. The provider’s own privacy rules apply, and it may charge you.

The app never switches to the cloud by itself.

### Passwords and tokens

They are kept in the macOS Keychain, not in the app’s own files. They are not part of a backup.

### Diagnostic reports

If something goes wrong, you can save a report. It contains no chats or files, and the app removes passwords, tokens, e-mail addresses and personal folder names. It is saved on your Mac and sent to nobody. Read it before you give it to someone.

### Remove your data

Open **Preferences**, then **Privacy**, and choose **Remove data from this Mac…**. You tick what should go. It moves to the Trash, so nothing is gone until you empty the Trash.

Dragging the app to the Trash doesn’t remove your chats and files. That way you can install it again and continue.

Passwords in the Keychain stay in both cases. Remove them in the Keychain Access app if you don’t need them any more.

## This website

These pages are plain files. They set no cookies, run no scripts, load nothing from other companies and count no visitors. We don’t have a form, an account or a newsletter.

The website is prepared for GitHub Pages. GitHub writes that it [logs the internet address of visitors](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) for security. We don’t get to see these logs. GitHub’s own privacy statement applies to them.

Downloads come from GitHub as well. GitHub sees your request, and it counts how often a file was downloaded. We don’t show that number.

If you follow a link to another website, the rules of that website apply. We don’t tell it which of our pages you came from.

## Questions

Ask on the [issues page on GitHub](https://github.com/OpenIteration/DENBOX-AI/issues). It is public, so don’t post anything private there.
