---
title: Help and answers
description: Answers for setting up DENBOX AI, slow answers, failed downloads, missing permissions, lost chats, updates and backups.
claims: make-something scene requirements free-memory model-hub no-updates backup remove-data diagnostics no-media-engines windows-preview windows-unsigned windows-needs
toc: yes
---
# Help

::lead Find your question below. All answers are for the Mac app, version {mac}, the developer preview. [Windows has its own part](#windows).

:::ask
[How do I set up a model?](#set-up-a-model)
[It says that a model needs more memory. What helps?](#it-says-that-a-model-needs-more-memory)
[Why are the answers slow?](#answers-are-slow)
[Why can’t it press anything in another app?](#it-cant-press-anything-in-another-app)
[The download of a model stopped. What now?](#the-download-stopped)
[The app closed by itself. Are my chats lost?](#the-app-closed-by-itself)
:::

## Getting started

### Can my Mac run it?

::also requirements compatible intel m1 m2 m3 m4 memory ram version supported windows iphone ipad android phone tablet

It needs a Mac with an Apple chip (M1 or later) and macOS 14 or later. It doesn’t run on iPhone, iPad or Android. For Windows there is [an app of its own](#is-there-a-version-for-windows). [Here is how to check](page:compatibility#find-out-which-mac-you-have). With 8 GB of memory you may get no answer from a model. [How much is enough](page:fit)

### macOS won’t open the app. What should I do?

::also unidentified developer unverified blocked gatekeeper signed notarized security warning cannot be opened malware damaged damage virus unsafe install start launch

That is expected with this preview, because Apple has not checked it. Read [why macOS stops this app](page:downloads#why-macos-stops-this-app) and then decide. Don’t switch off any protection of your Mac for it.

It is different if macOS says that the app is damaged, contains malware or will damage your computer. Then don’t open it. Move it to the Trash and tell us.

### Do I need an account?

::also login sign register hugging face password free cost price

No. You need a Hugging Face account only for cloud models, and an account at a search company only if you add its search service. The app can’t download a model whose publisher has to approve you first, even with an account.

### The app says “No model chosen”

::also choose missing none answer nothing first

The app can’t answer without an AI model, and none is included. Write a message and press **Send**. The line above the message box says which model this downloads and how large it is. When the model is ready, your message is answered. You can also choose a model yourself in **Preferences**, then **Models**. [Step by step](page:start).

## Downloading a model

### Set up a model

::also setup install add choose start begin first new llm ai

Here is the short version. [The guide](page:start) has every step, also for a model folder you already have.

1. Write a message and press **Send**. The app downloads a model that fits your Mac and then answers. It says so before you send.
2. Do you want another model? Open **Preferences**, then **Models**, press **Open the catalogue** and type its name into the search field. The [list of models](page:models#compare-models) says what to type. For a GGUF model, set the list of formats beside the field to **GGUF** first.
3. Look at the download size, the memory and the license. Then press **Download**.
4. The app checks every file and asks the model a test question. When it says **Ready**, press **Use this model**.

### Why does the app download something by itself?

::also automatic automatically auto download cancel stop data mobile hotspot metered expensive without asking

You sent a message, and there was no model that could answer it. The app says before you send that this starts a download, how large it is and that it comes from Hugging Face. It does this once, and nothing of your message is sent.

Press **Cancel** if you don’t want it. After that nothing is downloaded by itself anymore, also not after a restart. **Pause** holds the download until you press **Go on**.

It never starts by itself over a phone’s hotspot or in Low Data Mode, with too little free memory, or in a temporary chat. With too little free storage your question waits, and the download starts as soon as there is room. The line above the message box says so before. [All cases](page:start#when-it-doesnt-start-by-itself)

### The download stopped

::also failed fails interrupted stuck resume pause slow internet connection space disk full continue error

If the connection was lost, there is nothing to do. The download goes on by itself, also after a restart. If you paused it, press **Go on** above the message box, or **Resume** in **Preferences**, then **Models**.

Otherwise look at the line above the message box. It names the reason, for example too little free space on your disk. What has arrived is kept, so you don’t start from zero.

### It says a file is wrong

::also checksum match damaged corrupt failed download verify error

The app compares every file with its published checksum. If they differ, it deletes the file and doesn’t use it. Start the download again. If it happens again, choose another model.

### The model is not offered, or says it can’t be used

::also kind type why is my model refused stopped working janus deepseek sapiens d1 minicpm opencv gguf unsupported too large big refused missing format ollama approval gated

The app shows the reason next to the model. The usual ones are:

- It needs more memory than your Mac can spare. Choose a smaller one.
- It has a format the app can’t run. It runs MLX and GGUF.
- It needs its own program code. The app never runs that. Since version 0.16.1 it also refuses such a model if you added it earlier.
- It is of a kind that the app doesn’t run. Since version 0.17 some kinds of picture models no longer work, because the program code for them comes with limits on its use or without a clear license: {gone}. The app says so and deletes nothing. Among the kinds that work are {works}.
- Its publisher has to approve you first on Hugging Face. The app can’t download such a model, also not with a token. If you already have its files on your Mac, you can [add them from there](page:start#use-a-model-folder-you-already-have), and the app checks them first.

## Using the app

### Answers are slow

::also speed faster lag hang takes long time waiting performance hot heat battery fan

1. Open **Preferences**, then **Performance**. You see the memory, the heat and the speed of your last answers.
2. If the memory is nearly full, close other apps.
3. Choose a smaller model. This helps the most.
4. Plug in your Mac. The app saves power when the battery is at 20% or less, or when the Mac is hot.

### It says that a model needs more memory

::also insufficient memory pressure elevated short ram full low error free disk space close other apps try again smaller qwen4 8 16 24 32 gb no answer

Before every answer the app works out how much memory the chosen model needs. The message says how much that is and how much is free now.

1. Close apps and browser tabs you don’t need. Wait a minute and ask again.
2. Begin a new chat, or press the button for the memory at the message box and choose a shorter conversation. A long one needs more memory.
3. If it keeps happening, choose a smaller model in **Preferences**, then **Models**.
4. Does it name the space on the disk? Then free up at least 5 GB there.

Does it say that the model needs more than your Mac can give? Then closing apps doesn’t help, only a smaller model does. With 8 GB of memory even the smallest recommended one may not find enough. [What fits your Mac](page:fit)

Voice chat, tasks in Mac apps and legal cases always need as much as a very long chat: about 6 GB with Qwen3 1.7B, 9 GB with Qwen3-VL 4B and 11 GB with Qwen3 8B. That is the memory only. It doesn’t mean that these models can do tasks in Mac apps. If the app can’t work out what a model needs, it asks for 25 GB.

A task that DENBOX does alone needs more than a chat of normal length: about 5 GB free with Qwen3 1.7B, 8 GB with Qwen3-VL 4B and 9 GB with Qwen3 8B.

### An answer never finishes

::also stuck hang frozen freeze endless forever stop engine restart no answer nothing happens

1. Press **Stop**. Your chats stay.
2. Open **Preferences**, then **Diagnostics**, and press **Restart AI Engine**.
3. Ask again with a short question. If that works, the first one was probably too long.
4. If not, press **Verify Model Files** in the same place. It finds a damaged model. Download that model again.

### The answer is wrong

::also false mistake hallucination invented incorrect lies bad quality

AI models make mistakes, and they sound sure of themselves when they do. Ask again in other words, or try a larger model. For facts from your own documents, use Knowledge and open the source it names.

### It didn’t read my whole document

::also pdf file long pages cut missing attachment attach knowledge

The app gives the model up to 18,000 characters of each attached document and tells the model what was left out. The answer may not say so. For a long document, add it in **Preferences**, then **Knowledge**, and ask your questions there.

### Voice, video or pictures don’t work

::also microphone speak talk image audio sound recording transcribe engine

This download has no engine for them, and the app tells you so. Voice chat and making pictures are not possible with it. It also can’t read videos or recordings, because that needs a decoder the app doesn’t contain. Pictures you attach are not affected.

### DENBOX does it alone: what can it do?

::also agent task autonomous by itself work web search tavily brave searxng problem solving research wrong false sources key

It is a developer preview. In the menu of the agent beside the message box, choose **DENBOX does it alone** and write what you want done. DENBOX looks things up on the web, reads files you attach, calculates, writes new files and shows the result with its sources. [Step by step](page:tour#let-it-work-through-a-task)

**Don’t count on it to solve a problem by itself.** It can be wrong. In our tests with Qwen3-VL 4B, on made-up tasks and websites, it was right about half to two thirds of the time. It is not clearly better at reasoning than that small model alone, and it does not reliably notice false information on pages. Compare each source with what the answer says, and check what matters.

- **It finds too little on the web?** Without a search service that you set up, it searches only Wikipedia and Crossref, and reads pages whose address you write into the task. You can add a service in **Preferences**, then **Privacy**. [What goes where](page:privacy#a-task-that-denbox-does-alone)
- **It says that your model can’t do this?** It needs a model that the app runs itself on your Mac and that passed the app’s test for tools.
- **You said no to something?** That stays asked about: the words of a declined search, the link and the file. If you forbid something in the text of the task, use plain words in English or German, such as “do not open”. A file in the folder of the task can be read all the same, so take it out first. A synonym or a translation of a declined word is not always recognized, so read each question.
- **You gave it a long file?** The AI model gets only parts of it, about 8,000 characters chosen by the words of your task. The result says so. Of long web pages it gets parts too.
- **You want to keep its files?** They are not in a backup, and they leave the chat when a backup is restored. Copy them to another place.

### Make an invitation, a budget and slides from my files

::also something project invitation invite budget slides presentation break-even ticket price guests brief costs csv linked documents facts checkpoint branch powerpoint word excel

1. Press **Attach** and choose your files, for example a brief and a cost table. Write what you want and press **Make something**.
2. Fill in the form for what DENBOX didn’t find.
3. Press a marked value to see where it comes from. To change a fact, open **Values**, press **Review changes**, untick what should stay, and press **Apply**.
4. Save each document by itself. [Step by step](page:tour#make-an-invitation-a-budget-and-slides)

- **It asks for many amounts?** Save the cost table as `.csv` or `.tsv`. An Excel cost sheet is read as plain text and usually ends in the form.
- **It doesn’t fit your plan?** It makes one kind of project: a gathering with a price per person.
- **You want to keep the project?** “Export chats” leaves projects out. A backup has them. [What a project keeps](page:privacy#projects-and-3d-scenes)

Nobody has yet used this for a day’s work, and the saved files were not opened in Office, Keynote or LibreOffice. Look through each file before you pass it on.

### Open and change a 3D scene

::also 3d scene workspace model lamp turn rotate finish copper light animation glb ply xyz webgl ray tracing render frames

Press **Open 3D workspace** on the page of a new chat, or look in the options of the chat. It opens with a desk lamp. Drag to look around, select a part, and change its finish, place or size. [Step by step](page:tour#open-a-3d-scene)

- **You can’t find it?** A legal case and a temporary chat can’t hold a scene.
- **You see a simple picture instead of 3D?** Then the window can’t use WebGL. Everything can still be edited.
- **The picture is grainy or slow?** **High quality** needs longer on a busy or slower Mac. Choose **Auto** or **Lightweight**.
- **A suggestion is wrong?** A small model can miss what you meant. Nothing changes until you choose it.

### How do I ask for the weather or something current?

::also weather look up search web current now today temperature forecast live internet

Write it as a message, such as “How is the weather in San Mateo?”. DENBOX AI asks whether it may look, and shows what goes out and to whom. Choose **Look it up**. The answer names its sources and the time.

- **It answers without looking?** Write “look it up”. That means the question before.
- **It finds no prices, shops or news?** It knows the weather, Wikipedia, Crossref and pages whose address you give it. You can add a search service in **Preferences**, then **Privacy**. [What goes where](page:privacy#what-goes-online-and-when)
- **Nothing should be looked up?** Write “do not go online”. The app can miss an unusual way of saying it. The sure way is **Never** in **Preferences**, then **Privacy**.
- **There is no connection?** It says so, and goes on when the connection is back.

### How do I use flight mode?

::also flight mode airplane offline internet off switch wifi no connection

Press the plane below the message box, or open **Preferences**, then **Privacy**. DENBOX AI then stays off the internet, and models that are on your Mac keep answering. Your other apps go online as before. [What flight mode does](page:privacy#flight-mode)

### Can other programs use my models?

::also api server local host port key openai anthropic ollama claude code editor terminal command line cli denbox

Yes, if you start that. Open **Preferences**, then **Local API**. Make a key for the program, press **Start**, and enter the address and the key in the program. It has to know the way of asking of OpenAI, Anthropic or Ollama.

It is off until you start it, and it works on this Mac only. A key lets a program use your models. Take it back when you no longer need it. [What such a program gets](page:privacy#other-programs-and-the-terminal)

There is also a command for the terminal, `denbox`. [How to set it up](https://github.com/OpenIteration/DENBOX-AI/blob/v{mac}/docs/CLI.md)

### It can’t press anything in another app

::also permission permissions missing accessibility screen recording computer control click type allow denied agent

Computer use needs two permissions for **DENBOX Control**. Open **Preferences**, then **Setup**, to see whether they are on. After an update from 0.16 macOS asks for both once more. If they are on and nothing happens, [remove the entry and allow it again](page:permissions#a-switch-is-on-but-nothing-happens). Some apps are off limits on purpose, among them the common password apps, terminals and browsers.

It can also be the model. None of those the app recommends is known to manage longer tasks in other Mac apps, or tasks on the web. Small tasks in one app, written in the message box, are the exception: Qwen3-VL 4B did those of our test. [What we tried](page:models#which-model-each-task-needs)

### I said no to a permission and want to change that

::also permission permissions denied declined allow accessibility screen recording microphone missing grant settings

1. In the app, open **Preferences**, then **Setup**. Every permission is listed there with what it is for.
2. Press **Open System Settings** next to the one you want. macOS opens the right page.
3. Switch it on there. Then go back to the app and press **Check now**.

You don’t need any of them for chatting or for documents. [What each permission is for](page:permissions)

### How do I stop it at once?

::also halt cancel abort emergency keyboard shortcut agent click slider

Press **Stop** in the chat. In a task in Mac apps, Control-Option-Command-period also works from any app. In a task on the web, press Stop Agent in the browser window, or Command-period while that window is in front. In a task that DENBOX does alone, press **Stop**, or **Pause** to hold the next step. The app begins no further step.

**Control-Option-Command-period depends on your keyboard.** It works where an English or German keyboard has the period. On French, Belgian, Turkish Q and Dvorak keyboards that key has another sign. Use the **Stop** button there. You find it in the chat and in the blue bar.

What has already begun is different. A click that is under way can still go out, and a step on a web page can still finish. If a slider is moving in another app, Stop cuts the movement off.

## When something breaks

### The app closed by itself

::also crash crashed crashes quit unexpectedly lost chats recover safe

Open it again. Your chats are saved, but the last half second of typing can be lost. If it happens three times within half an hour, the app offers a safe mode.

### My chats are gone

::also lost missing deleted disappeared history recover recovery restore find old conversation

1. Look at the filter above the list of chats. It may show only some of them. Choose **All chats**.
2. Open **Archived** and **Trash** in the sidebar. You can restore a chat from both.
3. Did the app say that a part of your chats was damaged? It puts what it can read into a new file, marks what is missing, and keeps the damaged file. A text can stand in the wrong message after that. Connections, skills, scheduled tasks and some other things are off until you switch them on again. If nothing could be read, the list is empty. If you have a backup, [restore it](#how-do-i-restore-it).

A temporary chat is different. It is removed when you leave it or quit, and the app can’t bring it back. But while it is open, it is stored on this Mac. A Time Machine backup made in that time can keep it.

### What is the safe mode?

::also recovery start crash loop diagnostics

It starts the app without scheduled tasks, connected tools and extra skills. Your chats, files and the model still work. You turn it on and off in **Preferences**, then **Diagnostics**. Nothing is deleted.

### How do I look for the cause?

::also diagnostics report log logs check error find problem

Open **Preferences**, then **Diagnostics**, and run the check. You can save a report. It contains no chats and stays on your Mac until you give it to someone.

## Updates, backups and removal

### How do I update the app?

::also new version upgrade latest newer release

The app doesn’t update itself. Look at [Downloads](page:downloads) for a newer version, check the file, quit the app and drag the new one over the old one. Your chats and models stay. Make a backup first.

**Do you use a cloud model?** Choose it again once after the update to 0.19.0. The app now names the company that receives your text, and a choice from before does not count any more. [About cloud models](page:privacy#cloud-models)

**Do you use PerfLimiter’s AI Assistant?** Open DENBOX AI once after replacing it. PerfLimiter finds it only then.

**Do you want to go back to an older version?** It leaves the projects of “Make something” out of the backups it makes. So make your backup with the new version first. Did you train a version in Model Lab? Choose a normal model in **Preferences**, then **Models**, before you go back. An older version of the app can’t use what you trained.

Documents that you added to Knowledge or to a legal case before 0.18.1 are not read again, and adding the same file again changes nothing. To have them read as this version reads them, remove them and add them again. Removing a document from a case also deletes the saved results of that case, and the document gets a new number when you add it again. An assistant that was limited to a Knowledge document has to be given it again. Saved case analyses are not made again by themselves.

macOS will probably block the new copy again, because Apple has not checked it either. Press **Open Anyway** as you did the first time. [All steps](page:downloads#install-on-a-mac)

### Can I rely on reports and drafts from a legal case?

::also legal case declaration draft date dates citation citations court decision law wrong invented made up checked verified sources lawyer attorney memorandum chronology contradiction

**No. Don’t hand in or sign anything from a legal case before you have compared every date, name, quote and court decision with your own documents.** The app compares dates, numbers, names, quotations and laws in the sentences of the model with the passages they cite, and marks what it doesn’t find there. It doesn’t check whether a sentence means the same as its passage.

- The model can overlook something. “0 potential discrepancies found” doesn’t mean that your documents agree. If the app couldn’t compare all of them, the report says which ones.
- Text from scanned pages can contain wrong letters and digits without a warning.
- Look up each law and each court decision in an official source. The app can fetch the text of a US regulation, but it can’t look up court decisions.

**Did you make reports or drafts with version 0.16 or older?** There a date could be mixed up from two dates in your papers, or made up. Laws and court decisions could be invented, also where the text said that details were checked. If you handed in or signed something like that, please check it again. Speak with your lawyer or adviser if something is wrong. The app is not legal advice.

### I still have an older version

::also 0.23.0 0.18.1 0.17.1 0.17.0 0.16.4 0.16.3 0.16.2 0.16.1 0.16.0 0.15 license licence gpl old outdated security problem vulnerability notice advisory update replace which version

You find your version in **Preferences**, then **About**. If it is 0.16.0 or 0.16.1, please don’t go on using it. Both have security problems that were corrected in 0.16.2. We know of nobody who used them against anyone. But the app sends no reports, so we wouldn’t see it.

**You have 0.23.0?** 0.23.1 corrects faults of privacy when a message is looked up on the web. Please [update](#how-do-i-update-the-app). Until then, open **Preferences**, then **Privacy**, and choose **Never** for looking things up. [What was wrong, and what can still be missed](page:versions#published-versions)

**You have 0.18.1?** 0.23.1 corrects faults in it, for example in downloads of models, in the sources of Knowledge and in the record of tasks. Please [update](#how-do-i-update-the-app). If you use a cloud model, choose it again once.

**You have 0.17.1, 0.17.0, 0.16.4, 0.16.3 or 0.16.2?** 0.23.1 corrects faults of earlier versions, and it includes the security corrections of 0.18.1. Please [update](#how-do-i-update-the-app). Then go through the questions below that are for your version. Skip those that you answer with no.

**Did you pass on a copy of an older version?** Then please pass on the newest version instead. 0.16.0 to 0.16.4 contain parts made by others whose licenses have conditions of their own for that. [What was wrong](page:versions#published-versions)

0.16.0 to 0.16.4 can’t be downloaded any more.

:::more Questions to go through, for each version
**You have 0.17.1 or any version before it?**

1. Did you read a legal-case or Knowledge document with **Read file or transcribe**? That chat is not marked, also after the update. If you asked a cloud model, Ollama or LM Studio in it, the text could be given to that model. Start a new chat before you ask a cloud model or another program about such things.
2. Did you trust a folder on the **Code** page that came from someone else as a copy or an archive? Looking at a change or an earlier commit there could run a program you had not agreed to. If you don’t trust where the folder came from, get a fresh copy of the project.
3. Did you write about online research in a legal case? It could be switched on although you did not give that command. Look whether it is on for your cases.
4. Did you use online research in a legal case? A name from its papers that also stands in a mail or web address there could go out with a search, to the public law websites that the app asks. What was sent can’t be called back. 0.18.1 leaves such names out.
5. Did you attach a legal-case or Knowledge document to an ordinary chat, and later delete that message, remove the document from the case or from Knowledge, or export and import the chat? If you asked a cloud model, Ollama or LM Studio in it afterwards, later answers that repeat the document could be given to that model. Such a chat is not marked, also after the update. Start a new chat before you ask a cloud model or another program about such things.
6. Did you choose **Delete permanently** or **Empty Trash**, and rely on the words that everything is erased from this Mac? Backups that you made, and data that an earlier restore set aside, can still hold such chats. The update doesn’t delete these copies. Delete backups you no longer want. Remove what was set aside in **Preferences**, then **Privacy**, with **Remove data from this Mac…**.
7. Did you connect a tool that sends or changes something, and a call to it got no answer? The report said that the call had failed, although it may have been done. If it mattered, look at the service itself before you repeat it.

**You have any version before 0.17.1?**

1. Did you connect a program that you don’t fully trust, or allow the agent a command that you don’t fully trust? It could learn more about other programs on this Mac than it should, or get past other limits set for it. In some projects it could reach the data of DENBOX AI, with your chats. If another connection had a password at that time, please change that password.

**You have 0.16.0 to 0.16.4?**

1. Did you connect such a program or allow such a command? It could also change settings of other apps. Remove connections you don’t know. If an app behaves differently than before, look through its settings.
2. Did you agree to a long command, a tool call or a change of a file? The question could leave out a part without saying so. If the project, page or tool came from someone you don’t fully trust, look through what was changed there.
3. Did you allow the agent all ordinary buttons for the rest of a task? It could press some that do more than show something, without asking. If you were signed in there, look through what was sent, ordered, changed or deleted.
4. Did you delete a chat, a document or a legal case? The next new one could get what belonged to it, and an assistant could answer from a document that you never gave it. Keep that in mind when you read such answers.

**You have 0.16.0 to 0.16.3?**

1. Did you restore a backup that you did not make yourself? It could change more than your chats, and even run a program. If you don’t fully trust the person it came from, look through your connections, plugins, scheduled tasks and the folders on the **Code** page. Treat this Mac as possibly changed by a stranger’s program.
2. Did you pull or push on the **Code** page, in a project from someone you don’t fully trust? It could run a program or pass on your sign-in for the Git server. Make a new token or password at your Git server. Treat this Mac as possibly changed by a stranger’s program.
3. Did you allow a website in a Browse task? The task could open links and send some forms there without asking you. If you were signed in there, look through what was ordered, confirmed or changed.

**You have 0.16.0 or 0.16.1?** Make a backup, then [update the app](#how-do-i-update-the-app). Your chats, files, models and settings stay. After that, go through the questions above and these too:

1. Did you approve commands of the coding agent in a project, or let a connected tool change one? The update doesn’t clean a project that was changed before. If you don’t fully trust where the project, a document or the tool came from, don’t go on in that folder. Get a fresh copy from its source and take over only your own files. Change passwords and keys that were in it. If you saw something you can’t explain, check this Mac too. More is in [the notice about commands](https://github.com/OpenIteration/DENBOX-AI/security/advisories/GHSA-78xj-7g7q-fmgr).
2. Did you drop a web page file (`.html`) from someone else on the preview beside a chat, and did the window then show a strange page or stay empty? If you don’t trust the file, check this Mac and change important passwords. More is in [the notice about dropped files](https://github.com/OpenIteration/DENBOX-AI/security/advisories/GHSA-6pm7-cf39-cfpf).
3. Did you open a page that a model made in a chat, after the model had read a text from someone else? What was written in the page or typed into it may have been sent out. More is in [the notice about pages made in a chat](https://github.com/OpenIteration/DENBOX-AI/security/advisories/GHSA-f7r7-9v27-c97h).

These are only for people who had version 0.16.0:

1. Did you add a picture model from a folder that somebody gave you? Then read [the notice about model folders](https://github.com/OpenIteration/DENBOX-AI/security/advisories/GHSA-956j-7v5w-892j). It says how to look for a program in it, and what to do if you find one.
2. Did you use a cloud model in a chat that had a legal case, Knowledge, files, spoken words or a report of the agent in it? Then read [the notice about cloud models](https://github.com/OpenIteration/DENBOX-AI/security/advisories/GHSA-m265-3jxg-w9wc). What was sent can’t be called back.
3. Did you use **Remove data from this Mac…**? Some things stayed behind. Do it once more in the new version.
:::

**You can’t update yet?** Until then, trust no folder on the **Code** page that came from someone else, approve no commands in projects from others, and don’t pull or push there. Connect no program that you don’t fully trust. Restore only backups that you made yourself. Attach web page files with the button instead of dropping them. Type nothing private into pages made in a chat.

If you know someone else with 0.16.0 or 0.16.1, please tell them.

### How do I make a backup?

::also save copy export move another transfer

Open **Preferences**, then **General**, and choose **Back up chats, files and cases…**. You get one file. Models, passwords, tokens, plugins and the private folders of connections are not in it. The files of a task that DENBOX did alone are not in it either, so save what you still need. For a move to another Mac, keep your plugin folders and add them there again. The backup can be read by anyone who has the file, so keep it in a safe place.

### How do I restore it?

::also restore backup recover recovery bring back import

In the same place, choose **Restore from a backup…**. The app checks every file first. What you have now is not deleted. It moves to a folder called Backups. The files of tasks that DENBOX did alone leave their chats, so copy what you want to keep first. Connections, plugins, scheduled tasks, cloud answers and some other things are off afterwards, until you switch them on again. On another Mac, plugins stay blocked until you add them again.

Restore only backups that you made yourself. A backup from someone else also brings their notes and the instructions of their chats, and from then on these work like your own.

### How do I remove everything?

::also uninstall delete erase remove data clean trash

1. In the app, open **Preferences**, then **Privacy**, and choose **Remove data from this Mac…**.
2. Tick what should go. The app closes, opens again and moves it to the Trash.
3. Quit the app and drag it from **Applications** to the Trash.
4. Empty the Trash when you’re sure.

Passwords and tokens stay in the Keychain. [How to remove them](page:privacy#remove-your-data)

## Windows

### Is there a version for Windows?

::also windows pc laptop download exe zip installer setup intel amd arm snapdragon

Yes, an early preview for Windows 11 on PCs with an Intel or AMD processor. It was tested on no real PC and does much less than the Mac app. [Read the warnings and get the files](page:downloads#dl-windows)

### I have version 0.4.0 for Windows

::also windows update upgrade newer version privacy always never look up search password temporary chat

Please [update to {windows}](page:downloads#dl-windows). It corrects faults of privacy when something is looked up, and in temporary chats. Until then, open **Preferences**, then **Privacy**, and choose **Never** for looking things up. [What was wrong, and what to do](page:versions#windows)

### Windows warns about the app or blocks it

::also windows protected your pc smartscreen unknown publisher smart app control blocked unsigned signature run anyway virus

The files for Windows are not signed, so Windows warns before running them. Smart App Control blocks them. Leave it on. On such a PC the preview can’t run. [What the warning means](page:downloads#why-windows-warns)

If Windows or your virus scanner names a virus or a threat, don’t open the file, and tell us.

### Where do I get help with the Windows app?

::also windows issue bug report question problem f1

Press F1 in the app. Its Help works without a model and without internet. The other answers on this page are about the Mac app. If nothing there fits, open an [issue of the Windows app](https://github.com/OpenIteration/DENBOX-AI-for-Windows/issues) and say which Windows you have. Everybody can read issues, so leave out chats, documents and passwords.

## Report a problem

Look at the [open issues on GitHub](https://github.com/OpenIteration/DENBOX-AI/issues) first. If yours is new, open an issue. You need a free GitHub account. Tell us the version, which you find in **Preferences**, then **About**, what you did and what happened.

**Issues are public.** Don’t post chats, documents, passwords or tokens.

**Is it a security problem?** Then don’t describe it in public. [How to report it](page:project#report-a-security-problem)

**Is something wrong on this website?** Write it on the [issues page of the website](https://github.com/OpenIteration/DENBOX-AI-Website/issues).
