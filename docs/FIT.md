# The memory estimate

`assets/fit.mjs` answers: how much memory does a model need, and does that fit this Mac? It describes the **released app, version 0.16.3** (commit `5c8d563`). It is an estimate, not a measurement. `node tools/fit.mjs <clone of the app>` runs the app’s own functions with the same models and names every difference.

1 GB is 1,073,741,824 bytes in all results, as in the app and in “a Mac with 16 GB”. Sizes in `data/models.json` are in bytes.

## Where the numbers come from

| Part | Lower end | Upper end | Source in the app |
| --- | --- | --- | --- |
| Weights | size of the weight files | size of all downloaded files × 1.08 | `estimate()` in `models.py`; the size is `info['size']` from `details()` |
| Conversation | with 2 bytes, and layers with a window count only the window | 2 × layers × key-value heads × head size × 2 or 4 bytes × tokens | `conversation()`. Head size is `head_dim`, or hidden size ÷ heads. 2 bytes if the config names `bfloat16` or `float16`, else 4 |
| Work | 0.6 GB | 1.75 GB, and 1.3 GB more for one picture if the model reads pictures | upper end: `estimate()`, `PICTURE`. Lower end: see below |
| Limit | | 80% of the Mac’s memory, or a lower limit that a person types | `compatibility()` in `models.py`. The other 20% is the headroom for macOS and other apps |

The upper end, rounded to one decimal, is exactly the app’s figure “Memory while answering”. So **fits** means: the app offers the model, as far as memory is concerned, and at least 8 GB stay for macOS and other apps. **Tight** means: only the lower end fits, and the app does not offer it, or the app offers it, but less than 8 GB stay. **Over** means: not even the lower end fits. **Unknown** means: the upper end cannot be calculated. The app then plans with 25 GB or more.

The app decides with a conversation of 8,192 tokens. Another length changes our range, but not whether the app offers the model (`appAllows`).

**Lower end of the work.** It is the least that the whole process used beyond the weights and the conversation. On 23 December 2026 the project measured this on one Mac (M4 Max, 48 GB) with a development version after 0.16.3: 24 cases with four made-up models in the shape of small real ones, 0.64 to 1.29 GB, and 19 cases with Qwen3-VL-4B, 0.71 to 1.76 GB. We round the least of them down to 0.6. The table is not in a release yet, so no page quotes it. Nobody measured this with the released version itself. Four shapes and one real model on one Mac are little evidence, so the lower end stays a hint.

Until 23 December 2026 the lower end was 0.1 GB. That was a mistake: it came from the 3.3 and 1.2 GB in `docs/BENCHMARKS.md` of the app, which are only what the model library counts for itself. With Qwen3-VL-4B the whole process took 3.8 GB for a short question, 5.0 GB with a limit of 8,192 tokens and 8.0 to 8.5 GB with 32,768. For Qwen3-1.7B the whole process was not measured.

## Free memory before every answer

Version 0.16.0 asked for 25 GB with every model. Since 0.16.1 the app asks for what the chosen model needs (`need()` and `admit()` in `resources.py`):

- **The same formula,** with another length: 1,500 tokens, the text of the conversation and room for the answer, at most 32,768 and 8,192 more. For a chat of normal length that is about 4 GB with Qwen3 1.7B and about 8 GB with Qwen3-VL 4B or Qwen3 8B. Voice chat, tasks in Mac apps and legal cases always count the longest conversation.
- **The most it gives,** `most()`: 80% of the memory, or all but 4 GB or 10%, whichever is more. Above that it refuses, however much is free. On Macs with more than 20 GB this is more than the 80% for a download.
- **Not known:** 25 GB. The same for a model that runs in oMLX. A cloud model: 1 GB.

Nobody has tried a Mac with less than 48 GB, and the app’s own notes say not to count on answers with 8 GB. How much macOS leaves free cannot be calculated. That is why we call a model “tight” when less than 8 GB stay beside it. The 8 GB are our choice: as much as the smallest Mac has altogether. Nobody has measured it. So the website promises nothing for a Mac with 8 GB.

## A limit for GPU memory

Some people set a limit for the memory that the graphics part may use, for example with PerfLimiter. It can be typed, but nobody has to. **The released app does not know this limit.** `app` in the result therefore says what the app does without it.

- **One memory.** A Mac with Apple silicon has one memory for processor and graphics. A limit of 36 GB on a Mac with 48 GB is a part of the 48, not 36 more. The smaller of the two numbers counts: 80% of the memory, or the typed limit. A higher limit adds nothing.
- **Weights count once.** They lie in the shared memory and are not counted a second time for the graphics part.
- **Empty is not zero.** Without a typed limit the 80% rule applies. A typed 0 means 0, so nothing fits. The note `ceiling-zero` lets a page explain that an empty field was probably meant.
- **Unclear is not zero either.** `amount()` calls text such as “-5”, “lots” or “1e3” invalid.
- **Memory not known.** Then nothing is said to fit. If the lower end is already above the typed limit, the answer is still “over”.

macOS has a limit of its own for graphics memory. Neither the app nor the website reads it.

## Missing details

`missing` names what the publisher does not state. Without a size or without layers, the upper end is unknown. If only the number of key-value heads is missing, the range goes from one shared head to one for each head. The app says “unknown” if a size is missing, and it plans with 25 GB if layers or heads are missing. On a Mac with 32 GB or more it can therefore offer a model that we call “unknown”.

## Another compression, own numbers

- **Another compression** is calculated from the published size. MLX keeps 32 extra bits for every 64 numbers, so “4-bit” takes 4.5 bits for each number and “8-bit” 8.5. The four evenly compressed MLX models of the catalog that read only text agree with it. Models that read pictures, and mixed ones, have parts with another compression: there the size is unknown. Nobody checked whether such a version was published, and the page says so.
- **Own numbers.** A typed file size counts in units of 1,000,000,000 bytes, as model pages write it. Without it, the size is parameters × bits ÷ 8. Empty fields are unknown, never zero.

## One change that helps

If a model is tight or doesn’t fit, `change()` looks for one change after which it fits, in this order: a shorter conversation, a stronger compression, a smaller model that the app suggests itself. It only offers what the released app would accept too. That is why the conversation never gets shorter than 8,192 tokens: below that our number falls, but the app decides as before. A model that the app can’t run gets no suggestion, because no change of memory helps it.

## Compared with the app

Figures of the app’s own code, 8,192 tokens and 32,768 tokens:

| Model | Kind | App | Our range | App, long | Our range, long |
| --- | --- | --- | --- | --- | --- |
| Qwen3 1.7B, 4-bit | small | 3.6 | 2.4 to 3.6 | 6.2 | 5.0 to 6.2 |
| Qwen3-VL 4B, 4-bit | small, reads pictures | 7.3 | 4.6 to 7.3 | 10.7 | 8.0 to 10.7 |
| Llama 3.3 70B, 4-bit | large | 44.2 | 40.1 to 44.2 | 51.7 | 47.6 to 51.7 |
| Qwen3 30B A3B, 4-bit | mixture of experts | 19.8 | 17.3 to 19.8 | 22.0 | 19.6 to 22.0 |
| gpt-oss 20B, 4-bit | mixture of experts, window in half of the layers | 14.7 | 12.0 to 14.7 | 16.9 | 12.6 to 16.9 |
| Gemma 3 4B, 4-bit | config without heads | 25 | 3.8 to unknown | 25 | 3.8 to unknown |

- **Mixture of experts.** All weights stay in memory, also those of experts that are not used for a word. The number of experts changes nothing.
- **Missing details.** If a config does not state layers or heads, the app plans with 25 GB. We say “unknown”.
- **Compressed conversation.** DeepSeek-V2 stores it in another way. The app plans with 25 GB, we say “unknown”. The app refuses that model anyway, because its folder contains program code.
- **Longer than the model allows.** The formula of the app does not check it. We stop at the limit of the model and say so.
- **Pictures.** Both count one picture if the model reads pictures. Before an answer the app adds 1.3 GB for each further one. We only say so.
- **Number size.** Where a config states nothing, the app counts 4 bytes. Most models need 2, so our lower end uses 2.
- **A second formula.** Checking a folder that is already on the Mac (`doctor.py`) uses weights × 1.15 + 1.5 GB and leaves the conversation out. The website uses the formula for downloads.

## Planned, not released

A later version of the app is meant to show a range itself, and to use a limit from PerfLimiter if one is connected. It is being written and may change. Nothing of this may appear on the website as available.

## What this does not say

Whether a model runs at all. That depends on format, kind and files, and stands in `denbox` in `data/models.json`. The app has no estimate for GGUF files, because it cannot run them.
