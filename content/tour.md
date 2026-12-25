---
title: A short tour with examples
description: Worked examples with an invented project: ask about a file, trace an answer to its page, keep a project together, approve an action.
claims: local-chat free-memory attachments knowledge projects chats computer-use browse coding-agent alone tools
toc: yes
---
# A short tour

::lead Three steps to begin with, then more examples. The people, projects and documents in them are made up. The words in bold are the ones you see in the app.

::mac-note

:::guide
[Choose a model](#choose-a-model) | The app looks at your Mac and picks a model that fits.
[Find a passage in your documents](#find-a-passage-in-your-documents) | The answer names the file and the page, so you can check it yourself.
[Approve an action on your Mac](#approve-an-action-on-your-mac) | The app asks before it presses or types. You can say no.
:::

## Choose a model

::pose 1

The app can’t answer without a model, so this comes first. It looks at your Mac, picks one that fits, and downloads it with your first message. The line above the message box says so before you send. You can also choose another one. [How it works](page:start#just-write)

Every answer also needs free memory: about 4 GB with the smallest recommended model, more with a larger one. [How much is enough](page:fit)

Most examples on this page work with any model on your Mac. Some need one that can also read pictures.

| You want to | Model you need |
| --- | --- |
| Chat, or ask about a text, PDF or Office file | Any model on your Mac |
| Get answers from your documents, with the page | Any model on your Mac. The app refuses cloud models here |
| Ask about a picture | A model on your Mac that reads text and pictures |
| Let the app work in a project folder | A model on your Mac that passed the app’s test for tools |
| Let the app work in other Mac apps or on the web | One that passed the test for such tasks. So far we can’t recommend any, see below |
| Let DENBOX do a task alone | A model that the app runs itself on your Mac and that passed the app’s test for tools |

Under **Preferences**, then **Models**, the app shows next to each model what it passed in a test on your Mac: text, pictures, data and tools. A small model makes more mistakes than a large one.

**Don’t expect tasks in other Mac apps or on the web from the recommended models.** The app starts such a task only with a model that passed a test for them. Qwen3-VL 4B failed our test for such tasks in all 25 rounds, and the other two are not known to pass it. The test uses made-up windows and web pages. Most of the time the model wrote about the step instead of doing it.

[Compare the models](page:models#compare-models)

::steps 1

## Find a passage in your documents

::pose 2

Osric has the project brief as a PDF with four pages. He remembers 12 March, but somebody told him that the deadline has changed.

1. He opens **Preferences**, then **Knowledge**, presses **Add files…** and chooses `brief.pdf`. The app makes a copy for itself. The original isn’t changed.
2. In the chat he switches on **Knowledge** below the message box and asks his question.
3. The answer carries a number after each statement. Under it, **Sources** lists the file and the page.
4. He opens the file at that page and reads the sentence himself.

::trace

::screenshot answer

Choose [1] in the answer above to jump to the sentence it comes from, and the sentence to jump back.

**Why the page matters.** Page 1 of the same file still says: “The deadline is Friday 12 March 2027.” Only page 3 says that it moved. If an answer names page 1 here, you see at once that it is out of date.

**When the documents don’t tell.** Ask “Which company insures the footbridge?” and there is nothing to find in this file. The app tells the model to say exactly that. If an answer names no source, the app writes below it: “This answer cites no passage.”

:::note
**Always look at the source for something that matters.** The app checks that numbers and quotations really appear in the passage. It can’t check whether the answer understood the passage correctly.
:::

::claims knowledge

::steps 2

## Approve an action on your Mac

::pose 3

Mirela wants a note about the crane in the team’s planner, an app on her Mac. She lets DENBOX AI type it.

The example shows what the app asks and when. It doesn’t show what a model can do: none of those the app recommends is known to manage such a task. [Why](#choose-a-model)

1. Below the message box she opens the menu **Let the agent work in Mac apps or on the web** and chooses **Task in Mac apps**. This counts for one message only. A normal message never starts such a task.
2. She writes: “Put a note in Quay Planner: the crane comes on 9 February, the quay is closed to cars until noon.”
3. From now on the app asks her before it uses the other app, types or presses something.

:::approvals
### Let the agent use Quay Planner?
answer: approved
The question says what a yes means: the app can then read everything in the windows of Quay Planner during this task, also private content. She presses **Allow this app**.

### Type into “Note” in Quay Planner?
answer: approved
Below the question she sees the exact text. She presses **Type it**. Then the app looks at the field again. The text is there, so the step is marked **Done**.

### Press “Send to everyone” in Quay Planner?
answer: declined
She wanted a note, not a message to the whole team. She presses **Decline**. The button is not pressed, and the step is marked **Declined**.
:::

::screenshot approval

**What a no does in the app.** The step isn’t done, and the app doesn’t ask for it again in this task. If you write under **What should change? (optional)** what you want instead, it can come back with a different proposal. The task itself may go on with other steps, and the app asks before them too.

**How to end everything.** Press **Stop**. While such a task runs, Control-Option-Command-period also works from any app. The app begins no further step, but a click that has already begun can still go out. On French, Belgian, Turkish Q and Dvorak keyboards the shortcut doesn’t work this way, so use the button there. With **Pause** you can work in the app yourself and then press **Continue**.

**Being asked less often.** You can allow showing, hiding, sorting and selecting for the rest of a task at once. For sending, buying, deleting and the like the app always asks, and also for a button whose name it doesn’t understand. It goes by the names of the buttons and doesn’t notice a false one. So allow only websites and apps you trust. The common password apps, terminals and browsers are off limits.

:::note
**This part is a preview.** It has been tried in a few apps only, and it needs a macOS permission. Leave it off if you don’t want to use it. Everything else keeps working. [Which permissions the app asks for](page:permissions)
:::

::claims computer-use browse

::steps 3

## Ask about a file

Mirela has notes from a meeting, `meeting.txt`, and wants to know one thing.

1. She presses **Attach** below the message box and chooses the file. When she sends the message, the app reads it.
2. She types “When is the crane booked?” and presses **Send**.
3. The model reads the text of the file together with her question. The notes say: “The crane is booked for 9 February at seven in the morning.” That is what the answer should say.

This is good for one file and one chat. The app adds no source to the answer. If you want one, or have many documents, use Knowledge.

::claims local-chat attachments scanned-text

## Keep a project together

Everything about Lantern Quay should be in one place.

1. Osric presses **New project** in the sidebar and types the name. A new chat in this project opens.
2. An older chat belongs there too. He opens its menu, chooses **Move to project** and picks the name.
3. The sidebar now shows both chats together under the name of the project.

A project groups chats. Knowledge is separate from it: the documents there are for all chats in which you switch it on.

::claims projects chats

?mascot ## Chat with a companion
?mascot
?mascot This is {name}, the DENBOX robot. If you like, he answers in place of the usual assistant. Open **Preferences**, then **Characters**, to start a chat with him, or to choose how he talks and how he looks. He stays out of your chats until you choose him.
?mascot
?mascot ::claims companion
?mascot
## Let it work on code

The coding agent works in a project folder that you open under **Code**. Open the folder you want to work on, not your whole home folder. You choose how much it may do:

| Mode | What it does with files | When it asks |
| --- | --- | --- |
| **Ask** and **Plan** | Only reads | Not needed |
| **Edit** | Shows each change first | Before each change |
| **Agent** | Writes changes right away. **Undo these changes** brings the files back | Before each command and each call of a connected tool, unless you allowed exactly this command or this tool for the rest of the task |

Before a command the app shows it in full and asks “Run this command?”. You press **Run once** or **Decline**. The command has no network and can’t change files outside the project. It can’t read the rest of your home folder, except a few folders with programming tools. But it can read files elsewhere, for example on another disk. In the project it can’t read files that hold passwords or keys by their usual names, such as `.env`, `credentials.json` or `server.key`. Under another name it can’t know them. It can read the project’s `.git/config`, also an address with a password written into it. What a command prints goes to the model.

So look at what a command reads and changes before you say yes. Undo doesn’t cover files that a command changed. You can also allow exactly this command for the rest of the task.

::claims coding-agent

## Let it work through a task

This is new, and it is a developer preview. In the menu **Let the agent work in Mac apps or on the web** you find **DENBOX does it alone**. You write what you want done. DENBOX looks things up on the web, reads and writes files, calculates and hands over a result with its sources.

:::note
**Don’t count on it to solve a problem by itself.** It can be wrong. In our tests with Qwen3-VL 4B, on made-up tasks and websites, it was right about half to two thirds of the time. It is not clearly better at reasoning than that small model alone, and it does not reliably notice false information on pages.
:::

1. Osric writes what he wants done. He can attach text, tables, Word, Excel, PowerPoint and PDF files.
2. Before the first step that leaves his Mac, writes a file or runs a program, one card says what the task may do and who gets the search words. He presses **Start** or **Do not start**.
3. While it works he can press **Pause** or **Stop**, or write something that it should know. What he says no to stays asked about: the words of a declined search, the link and the file.
4. He reads the result, opens each source and compares it with what the answer says. He also checks figures, tables, plans and anything important.

Without a web search service that you set up in **Preferences**, then **Privacy**, it searches only Wikipedia and Crossref, and reads pages whose address you write into the task. So it often can’t find prices, opening hours or news. Of a long file the AI model gets only parts, and the result says so. [What goes where](page:privacy#a-task-that-denbox-does-alone)

A task needs more free memory than a chat of normal length: about 5 GB with Qwen3 1.7B, 8 GB with Qwen3-VL 4B and 9 GB with Qwen3 8B.

It does not use your Mac apps, does not sign in, send or buy, and does not overwrite or delete your files. The small programs it can run were tried on macOS 27 only. Cloud models, Ollama and LM Studio can’t do such a task, and legal cases and temporary chats don’t start one.

::claims alone

## Add tools and plugins

A plugin is a folder with instructions, ready-made prompts and connections to other tools. The app doesn’t download any. You add a folder you already have.

1. Open **Preferences**, then **Plugins**, and press **Add from a folder**. The app lists what is inside before it adds anything.
2. Press **Add, switched off**. The plugin does nothing until you switch it on.
3. Its connections are listed under **Tools**. Every tool in them starts off too. Switch on only what you need.
4. When the coding agent wants to use a tool, you see everything it would send. You press **Use once** or **Decline**, or allow this tool for the rest of the task. After a no you aren’t asked again about the same content in this task.

If a tool changes after you allowed it, the app refuses it until you have looked at it again.

If a tool was sent something and gave no answer, the report says that it is not known whether it was done. The next call to that tool asks you again, also if you had allowed it for the rest of the task.

::claims tools
