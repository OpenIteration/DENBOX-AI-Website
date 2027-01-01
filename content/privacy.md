---
title: Privacy in the app
description: What DENBOX AI keeps on your Mac, what goes online and when, and which permissions it needs.
claims: windows-data flight-mode local-api terminal model-lab make-something scene local-chat network first-message cloud alone not-encrypted keychain diagnostics remove-data legal knowledge no-full-disk
toc: yes
---
# Privacy in the app

::lead Your chats and files stay on your Mac unless you choose otherwise. This page says what the app keeps, and in which cases it goes online. [The website has its own page](page:web), and [Windows its own part](#on-windows).

::fine On this page: [the Mac app](#what-stays-on-your-mac) and [the Windows app](#on-windows). What it says can be compared [with the source](#sources).

:::sides
On your Mac | Your chats, notes and files | Knowledge documents and legal cases | The model that reads and answers
Goes online when you | download a model | ask for a search or a web page | let DENBOX do a task alone | agree to send a message to a cloud model
:::

## What stays on your Mac

Your chats, notes, attached files, knowledge documents and cases are stored in a folder on your Mac. A model on your Mac reads and answers your messages. You don’t need an account.

The app doesn’t add its own encryption to this folder. FileVault, which is part of macOS, protects it while your Mac is off. You find FileVault in **System Settings**, under **Privacy & Security**.

Other people who can use your user account on this Mac can also read the folder.

## Projects and 3D scenes

Both are stored in the same folder on your Mac, with the chat they belong to.

A project of “Make something” keeps its own copy of the text of the files you attached, your values and its history. A file that you remove from the project stays in that history until you delete the project or its chat. The files are read on your Mac. What you save holds the values you accepted last, but not your source files, their names or the history.

A 3D scene keeps its earlier states and the files you added to it, until you delete the scene or its chat. If you describe a change in words, a model on your Mac gets your words and a description of the scene, without the files in it. The request is not kept, and cloud models are not used for this. If you export the whole scene, the files you added go along, without the history and the chat.

A backup holds both, and it is not encrypted. “Export chats” leaves projects out.

## Model Lab

Examples and trained versions are kept in the same folder on your Mac. Only you put examples in. Nothing is trained or uploaded by itself. Temporary chats, legal cases, and chats with files or documents are refused. If you delete a set, its examples and their copies go. A version that was trained with them keeps what it learned until you delete it too.

They are not in a backup. To keep a set, open it and choose **Save as a file…**. If you remove your chats and settings from this Mac, Model Lab goes with them.

## Secure Folder

It keeps details for forms, such as your name and address, and receipts. It is off until you switch it on in **Preferences**, then **Privacy**. The file is encrypted, its key is in the Keychain, and it opens with Touch ID or your password. It is in no backup and no export, and no search finds it.

Card numbers and codes never go in. The app also leaves them out of a message before it is saved, if it knows them as such. It doesn’t know all of them, so don’t write any into a chat. [What it holds, and what it does not](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/docs/SECURE_FOLDER.md)

## Flight mode

One switch keeps DENBOX AI off the internet: the plane below the message box, or **Preferences**, then **Privacy**. Cloud models, downloads, web searches and connections that use the internet are refused, and ended if they were running. Chats with a model on your Mac, your files and Knowledge go on. The switch stays as you left it after a restart.

It is a switch for DENBOX AI, not for your Mac. Other apps, macOS and iCloud go online as before. [What it covers, and what it does not](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/docs/FLIGHT.md)

## Other programs and the terminal

You can let other programs on this Mac use your models, in **Preferences**, then **Local API**. It is off until you start it. It listens on this Mac only, and each program needs a key that you make and can take back.

Such a program gets text from a model, but none of your files or chats. If it offers tools, the model can only propose to use one. What the program does with an answer is up to that program.

DENBOX AI keeps a list of runs: which model answered when, for whom and how it ended. It never holds a word of a question or an answer. Temporary chats and legal cases leave no line in it. Instructions that you save under a name with the command `denbox` are kept in the app’s folder, and a program with a key can read them. So write no secrets into them.

## What goes online, and when

**Opening the app and typing contact nobody.** These things do:

| You do this | Who is contacted | What is sent |
| --- | --- | --- |
| Send a message while the app has no model | Hugging Face | A request for the files of one model. The line above the message box names it before you send. Nothing of your message goes there |
| Open the list of models, search it, or download a model | Hugging Face | Your search words, or a request for the model’s files |
| Ask for a web search | Wikipedia and Crossref | The words you search for |
| Say yes when a message needs something current | Open-Meteo for the weather. For the rest Wikipedia, Crossref, a search service that you added, or the page you name | The name of the place, the search words, or the address. The question shows them before you agree |
| Say yes to filling in a form | That website | The answers in the draft, and what its pages load. Many sites send each letter while it is typed |
| Say yes to a task that DENBOX does alone | Wikipedia, Crossref, a search service that you added, and the websites whose pages it reads | [The search words and page addresses of the task](#a-task-that-denbox-does-alone) |
| Approve a web page | That website | The address of the page |
| Schedule a web search | Wikipedia and Crossref | The words, each time it runs |
| Let the app work on a website | That website, and whatever its pages load | What you approve there. The window opens without your sign-ins |
| Look up a US regulation in a legal case | eCFR and the Federal Register | The number of the regulation, or your search words. This is off until you switch it on for the case. The app stops a search with names or places that it found in the documents of the case. It can miss some, so don’t type names, birth dates, file numbers or phone numbers into such a search |
| Let the coding agent use a tool you connected | The service you chose | What the agent sends. You see it before each call, unless you allowed that tool for the rest of the task |
| Use Pull or Push in a code project | The server of that project | Your code changes |
| Open a commit or switch branch in a partial clone, which is a copy that left some files on the server | The server of that project | A request for the missing files |
| Agree to send a message to a cloud model | Hugging Face and the provider you picked | What the app shows you before, see below |
| Connect Ollama or LM Studio, and let one of its models answer | That program, at the address you entered | The same text as for a cloud model. The settings of that program decide what it keeps or passes on, also when it runs on this Mac. If the address is not on this Mac, the app shows you the text each time and asks |

**Private words in a search.** The app asks before words from your files and earlier messages go into a search for a message. It makes no search with an access key or a password that it recognizes. It can miss some: a password that nothing clearly calls one, usual words, or a word that the model translated. It can also miss an unusual way of saying “do not go online”. The sure way is **Never** in **Preferences**, then **Privacy**. [What 0.23.1 corrects](page:versions#published-versions)

If you cancel the download of the first model, the app doesn’t start one by itself again. A download that has begun goes on after a lost connection or a restart, until you pause or cancel it.

Each of these services sees your internet address, as every website does. If you saved a Hugging Face access token, it goes along when you download a model or open the list of cloud models. Commands you type in the app’s terminal can contact anything you tell them to.

## A task that DENBOX does alone

This is a developer preview.

:::warn
**The search words can say more than you typed.** The AI model writes them, and can repeat names or other private things that you wrote into the task. So leave out of a task what must not reach a search company.
:::

Before the first step that leaves your Mac, writes a file or runs a program, a card says what the task may do and who gets your search words. After your yes, search words and page addresses usually go out without a further question.

- It searches Wikipedia and Crossref. You can add one search service of your own under **Preferences**, then **Privacy**, **Web search**: Tavily, Brave Search or your own SearXNG. For Tavily and Brave you need an account with the company, and its terms apply. Brave also asks for a payment card and can charge it. Tavily may keep the search words and use them to train AI models. Brave keeps them for up to 90 days with your account. Whoever runs a SearXNG sees them, and it passes them on to other search engines. We have not tried these three with the real services yet.
- It reads public web pages. Those websites see your internet address.
- It asks again before it opens a link on a page, or an address that you wrote, if it looks as if it did something, for example to order or delete. A result of a search is asked about for this only if its address also hands something over. The app goes by the look of the address. A page can do something when it is only opened, and then nobody may be asked.
- Once the task has read one of your files or run a program, it also asks before a search with words that you did not type and before it follows a link on a page.
- If you decline a search, a link or a file, the app asks again before it tries it. What you forbid in the text of the task is asked about too, if you use a common English or German wording such as “do not open”. Forbidding a file there does not keep the task from reading it when it lies in the folder of the task, so take it out first. A synonym or a translation of a declined word is not always recognized, so read each question.
- Legal cases and temporary chats don’t start such a task. A chat with such a task is not sent to a cloud model or another program.

## Cloud models

**The app never switches to the cloud by itself.** Cloud models are off at first. To use one, you have to tick a consent box, add your own Hugging Face access token, and pick a model and the company that runs it.

### What you see before each answer

**The app asks before each answer of the cloud model.** It shows you the exact text, the model and the provider. Nothing is sent before you press **Send to the cloud**. A sum or a web search that you ask for in such a chat is done by the app itself, without this question. The text can hold:

- your message
- up to eight earlier messages of the same chat, with the text of their files and their answers, also those of the model on your Mac
- the instructions for the chat, the assistant or the skill, and those of the app itself
- the notes you saved for the app to remember
- the text of files you attached

If something in it looks like a password or a key, the app names it, and you have to tick it separately.

The provider’s own privacy rules apply, and it may charge you.

### The rest stays on your Mac

That is pictures, sound and video, legal cases, answers from Knowledge, reports of the agent, and what you spoke in voice chat. If a chat holds one of the last four, the app doesn’t use a cloud model in it at all. If version 0.16 or older wrote in the chat, it leaves out what you didn’t ask a cloud model at the time, and says how many messages that is.

### What you have to look at yourself

**The app can’t recognize everything.** Read the text before you agree, also the parts that are folded. Private text that you typed or pasted yourself is in it, and so is a note you saved from a private answer. If you want to be sure, use a new chat for a cloud model.

**Notes you saved are part of it.** Open **Preferences**, then **Memory**. Clear the box next to a note with private content, or delete the note, before you use a cloud model. A note that belongs to one project is used only in the chats of that project, and a temporary chat uses no notes at all.

The instructions of a chat stay with that chat. A new chat starts without any, except when you start it with an assistant. Then the instructions of the assistant are part of the text.

### If you used an older version

:::note
**Did you choose a cloud model before version 0.19.0?** Choose it again once. The app now names the company that receives your text, and a choice from before does not count any more.

**Did you read a legal-case or Knowledge document with “Read file or transcribe” before version 0.18.1?** That chat is not marked. Start a new chat before you ask a cloud model or another program about such things. The same goes for a chat to which such a document was attached and then deleted.

**Did you use a cloud model with version 0.16.0?** That version could send more, also from legal cases and from your documents. [What to do](page:help#i-still-have-an-older-version)

**Did a model make a page for you in a chat, with version 0.16.0 or 0.16.1?** Such a page could send out what was written in it or typed into it. [What to do](page:help#i-still-have-an-older-version)
:::

## Passwords and tokens

They are kept in the macOS Keychain, not in the app’s own files. The key of a search service that you add is kept there too. They are not part of a backup.

## Diagnostic reports

If something goes wrong, you can save a report. It contains no chats or files, and the app removes passwords, tokens, e-mail addresses and personal folder names. It is saved on your Mac and sent to nobody. Read it before you give it to someone.

## Remove your data

Open **Preferences**, then **Privacy**, and choose **Remove data from this Mac…**. You tick what should go. It moves to the Trash, so nothing is gone until you empty the Trash.

Dragging the app to the Trash doesn’t remove your chats and files. That way you can install it again and continue.

Passwords, tokens and the key of a search service stay in the Keychain in both cases. Remove your connections, your search service and the Hugging Face token in Preferences first, or delete them later in the Keychain Access app.

## Permissions

Chatting and working with documents needs no special permission. macOS asks you itself if a feature needs one, and you can say no. The app never asks for Full Disk Access, the camera or notifications. [All permissions and what they are for](page:permissions)

## On Windows

What stands above is about the Mac app. The [early preview for Windows](page:downloads#dl-windows) is a different app with fewer parts:

- Your chats are kept on your PC, in the folder `%LOCALAPPDATA%\DENBOX AI`. They are not encrypted. Whoever can use your Windows account can read them.
- The app goes to huggingface.co to get a model, and when you open the catalog of models. Hugging Face then sees your internet address.
- If you ask for something current, it shows what goes out and to whom: the name of a place to Open-Meteo for the weather, search words to Wikipedia and Crossref, or the address of a page. They are sent only after your yes, unless you allowed such lookups for good. The app asks again about words from your files and earlier messages, and it can miss some. The sure way is **Never** in **Preferences**, then **Privacy**. [What 0.4.1 corrects](page:versions#windows). Pages are opened in a separate window that is signed in nowhere.
- Flight mode switches the internet of the app off.
- The Secure Folder, for your name and address in forms, is off until you switch it on. Windows encrypts it for your account.
- For a task in another program, it reads the one window that you choose, until the task ends. Only a model of the app on your PC gets that text.
- There are no cloud models in it. If you connect Ollama or LM Studio, that program gets your question and may pass it on.
- Its window is drawn by Microsoft Edge WebView2, a part of Windows. It can send diagnostic data to Microsoft, and DENBOX AI can’t switch that off. How much is set in Windows, under Privacy & security, Diagnostics & feedback.

[The security page of the Windows app](https://github.com/OpenIteration/DENBOX-AI-for-Windows/blob/v{windows}/SECURITY.md) has the details.

## This website

The website is something else and has [a privacy page of its own](page:web).

## Questions

Ask on the [issues page on GitHub](https://github.com/OpenIteration/DENBOX-AI/issues). It is public, so don’t post anything private there.
