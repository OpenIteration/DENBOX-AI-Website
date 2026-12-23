---
title: Choose a model
description: How to pick an AI model that fits your Mac: memory, download size, format and license, with a worked example.
claims: model-hub memory-estimate model-check no-model-code
toc: yes
---
# Choose a model that fits your Mac

::lead The model is the part that writes the answers. You choose it yourself, and the most important question is how much memory your Mac has.

## Find out how much memory you have

Open the Apple menu in the top left corner and choose **About This Mac**. The line **Memory** shows a number such as 16 GB. You can’t add memory to a Mac with Apple silicon later, so this number is your limit.

## Models the app recommends

The app shows these in **Preferences**, then **Model**. The numbers come from its documentation for version 0.16.0.

| Model | Download | Suggested for |
| --- | --- | --- |
| Qwen3 1.7B, text only | 1.0 GB | Macs with 8 GB of memory |
| Qwen3-VL 4B, text and pictures | 3.1 GB | 16 GB or more |
| Qwen3 8B, text only | 4.6 GB | 24 GB or more |

Larger models often give better answers, but they answer more slowly and need more memory. Start with the recommended one. You can add another later and compare them.

These suggestions have not been tried on Macs with 8, 16 or 24 GB. All tests so far were made on one Mac with 48 GB.

## Will it run?

The app estimates the memory like this:

1. Take the size of the model’s weights and add 8%.
2. Add the space for the conversation. A longer conversation needs more. The app plans for 8,192 tokens, which is several thousand words.
3. Add 1 GB for the work itself.

If the result is more than 80% of your Mac’s memory, the app doesn’t offer the model for download. The rest is needed by macOS and your other apps.

The number of experts makes no difference. A “mixture of experts” model uses only a part of itself for each word, but all of it has to be in memory.

**An example with round numbers.** A model has 5 GB of weights, and the conversation needs 1 GB. That makes 5.4 + 1 + 1 = 7.4 GB. A Mac with 16 GB allows 12.8 GB, so it fits. A Mac with 8 GB allows 6.4 GB, so it doesn’t.

:::note
**This is an estimate, not a promise.** If many other apps are open, a model that fits on paper can still be slow. Close what you don’t need, or choose a smaller model.
:::

**Two ways to count a gigabyte.** For memory and in the app, 1 GB is 1,073,741,824 bytes. Many websites, and the table above, count 1 GB as 1,000,000,000 bytes. That is why a download of 4.6 GB appears in the app as 4.3 GB.

**What the estimate leaves out:** pictures you add to a conversation, and details that a model’s publisher did not state. In both cases a model can need more than the app says.

::claims plan-fit

## Names and formats

- **4-bit** means that the model was compressed. It needs less memory and answers a little less precisely.
- **B** stands for billions of parameters. More parameters need more memory.
- **MLX** is the format this version of the app uses. It is made for Apple silicon.
- **GGUF** is another common format. The app can recognize it, but not run it yet.

## Use a model you already have

If you have a model folder in the MLX format, you don’t need to download it again. In the app, open **Preferences**, then **Model**. **Check a model folder…** tells you whether it works and what is missing. The app uses the folder where it is and doesn’t copy it.

::claims model-check no-model-code plan-gguf plan-servers plan-perflimiter

## Licenses

Every model has a license from its publisher. Some don’t allow commercial use. The app shows the license before you download. Read it if you use the model for work.
