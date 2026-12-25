# The memory estimate

`assets/fit.mjs` answers: how much memory does a model need, and does that fit this Mac? It counts like **the app, version 0.18.1**: the same range, the same limit. It is an estimate, not a measurement. `node tools/fit.mjs <clone of the app>` runs the app’s own functions with the same models and names every difference.

1 GB is 1,073,741,824 bytes in all results, as in the app and in “a Mac with 16 GB”. Sizes in `data/models.json` are in bytes.

## Where the numbers come from

| Part | Lower end | Upper end | Source in the app |
| --- | --- | --- | --- |
| Weights | size of all downloaded files | the same × 1.08, for GGUF × 1.15 | `fit()` in `models.py`; the size is `info['size']` from `details()` |
| Conversation | with 2 bytes, and layers with a window count only the window | 2 × layers × key-value heads × head size × 2 or 4 bytes × tokens. Windows count only for kinds of models where the engine uses them | `cache_range()`. Head size is `head_dim`, or hidden size ÷ heads. 2 bytes if the config names `bfloat16` or `float16`, else 4. GGUF: always 2 bytes and no windows, `_gguf_record()` |
| Work | 0.2 GB | 1.75 GB, for GGUF 1.5 GB | `fit()`, `WORK`, `WORK_GGUF` |
| One picture | patches × width × 2 bytes | patches × width × 16 + heads × patches² × 4 bytes, and its place in the conversation | `picture_range()`: `vision` in `data/models.json`, for 1024 × 1024 points. The page counts it with the work |
| Limit | | 80% of the Mac’s memory, or a lower limit that a person types | `room()`. The other 20% is the headroom for macOS and other apps |

The upper end, rounded to one decimal, is exactly the figure the app plans with. So **fits** means: the app offers the model, as far as memory is concerned, and at least 8 GB stay for macOS and other apps. **Tight** means: only the lower end fits, and the app does not offer it, or the app offers it, but less than 8 GB stay. **Over** means: not even the lower end fits. **Unknown** means: the upper end cannot be calculated. The app then plans with 25 GB or more. The app itself has the same four words without the rule about 8 GB, which is our own.

The app decides about a download with a conversation of 8,192 tokens, for a GGUF file without the conversation. Another length changes the range, but not whether the app offers the model (`appAllows`).

**Lower end of the work.** The 0.2 GB are the app’s figure, measured with two small models. What the whole process used beyond weights and conversation was more: 0.64 to 1.29 GB in 24 cases with four made-up models in the shape of small real ones, 0.71 to 1.76 GB in 19 cases with Qwen3-VL-4B, on one Mac (M4 Max, 48 GB) on 23 December 2026 with a development version. Until version 0.17.0 this page used 0.6 GB for that reason. Now the app shows a range itself, and two different lower ends for the same model would only confuse. The page says that most answers need more.

With Qwen3-VL-4B the whole process took 3.8 GB for a short question, 5.0 GB with a limit of 8,192 tokens and 8.0 to 8.5 GB with 32,768. All of it lies within the range. For Qwen3-1.7B the whole process was not measured.

After its test on a Mac the app replaces the size of the files by the memory it measured there. This page cannot know that figure.

## Free memory before every answer

Version 0.16.0 asked for 25 GB with every model. Since 0.16.1 the app asks for what the chosen model needs (`need()` in `models.py` and `admit()` in `resources.py`):

- **The same formula,** with another length: the text of the conversation and room for the answer. For a short question that is 3.8 GB with Qwen3 1.7B, 6.2 GB with Qwen3-VL 4B and, calculated only, 7.7 GB with Qwen3 8B. Voice chat, tasks in Mac apps and legal cases count 32,768 tokens: 6.2, 9.4 and 10.9 GB. Attached pictures count one by one.
- **A shorter conversation.** The button for the memory at the message box limits the length, and then the app asks for no more than that.
- **GGUF** sets aside the whole length at once, 32,768 tokens if nobody chose less. If that is not free, it takes only what the answer needs.
- **The most it gives,** `most()`: 80% of the memory, or all but 4 GB or 10%, whichever is more. Above that it refuses, however much is free.
- **Not known:** 25 GB. The same for a model that runs in oMLX.

Nobody has tried a Mac with less than 48 GB, and the app’s own notes say not to count on answers with 8 GB. How much macOS leaves free cannot be calculated. That is why we call a model “tight” when less than 8 GB stay beside it. The 8 GB are our choice: as much as the smallest Mac has altogether. Nobody has measured it. So the website promises nothing for a Mac with 8 GB.

## A limit for GPU memory

Some people set a limit for the memory that the graphics part may use, for example with PerfLimiter. It can be typed into the calculator’s field “GPU memory limit, GB (optional)”, but nobody has to. The app reads it only if PerfLimiter is connected, and then its range is compared with that limit. **A lower limit never forbids a download,** and the check before an answer does not look at it. `app` in the result therefore says what the app does without it.

- **One memory.** A Mac with Apple silicon has one memory for processor and graphics. A limit of 36 GB on a Mac with 48 GB is a part of the 48, not 36 more. The smaller of the two numbers counts: 80% of the memory, or the typed limit. A higher limit adds nothing here. The app itself differs: with PerfLimiter connected, `room()` of its `models.py` takes the limit, but at most the memory less 4 GB or 10%, whichever is more. So on a Mac with much memory it can count more than this page, and on one with little memory less.
- **Weights count once.** They lie in the shared memory and are not counted a second time for the graphics part.
- **Empty is not zero.** Without a typed limit the 80% rule applies. A typed 0 means 0, so nothing fits. The calculator then says under the field that an empty field was probably meant (note `ceiling-zero`).
- **Unclear is not zero either.** `amount()` calls text such as “-5”, “lots” or “1e3” invalid.
- **Memory not known.** Then nothing is said to fit. If the lower end is already above the typed limit, the answer is still “over”.

macOS has a limit of its own for graphics memory. Neither the app nor the website reads it.

## Missing details

`missing` names what the publisher does not state. Without a size or without layers, the upper end is unknown. If only the number of key-value heads is missing, the range goes from one shared head to one for each head. The app says “unknown” if a size is missing, and it plans with 25 GB if layers or heads are missing. On a Mac with 32 GB or more it can therefore offer a model that we call “unknown”.

## Another compression, own numbers

- **Another compression** is calculated from the published size. MLX keeps 32 extra bits for every 64 numbers, so “4-bit” takes 4.5 bits for each number and “8-bit” 8.5. The four evenly compressed MLX models of the catalog that read only text agree with it. Models that read pictures, and mixed ones, have parts with another compression: there the size is unknown. Nobody checked whether such a version was published, and the page says so.
- **Own numbers.** A typed file size counts in units of 1,000,000,000 bytes, as model pages write it. Without it, the size is parameters × bits ÷ 8. Empty fields are unknown, never zero.

## One change that helps

If a model is tight or doesn’t fit, `change()` looks for one change after which it fits, in this order: a shorter conversation, a stronger compression, a smaller model that the app suggests itself. With a typed limit it looks for one after which the model stays within that limit. It only offers what the released app would accept too. That is why the conversation never gets shorter than 8,192 tokens: below that our number falls, but the app decides as before. A model that the app can’t run gets no suggestion, because no change of memory helps it.

## Compared with the app

The range of the app’s own code and of the page, in GB:

| Model | Kind | 8,192 tokens | 32,768 tokens |
| --- | --- | --- | --- |
| Qwen3 1.7B, 4-bit | small | 2.0 to 3.6 | 4.6 to 6.2 |
| Qwen3-VL 4B, 4-bit | small, reads pictures | 4.2 to 7.2 | 7.6 to 10.6 |
| Llama 3.3 70B, 4-bit | large | 39.7 to 44.2 | 47.2 to 51.7 |
| Qwen3 30B A3B, 4-bit | mixture of experts | 17.0 to 19.8 | 19.2 to 22.0 |
| gpt-oss 20B, 4-bit | mixture of experts, window in half of the layers | 11.7 to 14.3 | 12.2 to 15.4 |
| Gemma 3 4B, 4-bit | config without heads | 3.4 to unknown, app 25 | 3.4 to unknown, app 25 |
| Qwen3 0.6B, Q8_0 | GGUF | 1.7 to 3.1 | 4.3 to 5.7 |
| Qwen3 8B, Q4_K_M | GGUF | 6.0 to 8.0 | 9.4 to 11.4 |

- **Mixture of experts.** All weights stay in memory, also those of experts that are not used for a word. The number of experts changes nothing.
- **Missing details.** If a config does not state layers or heads, the app plans with 25 GB. We say “unknown”.
- **Compressed conversation.** DeepSeek-V2 stores it in another way. The app plans with 25 GB, we say “unknown”. The app refuses that model anyway, because its folder contains program code.
- **Longer than the model allows.** Both stop at the limit of the model. We say so.
- **Pictures.** Both count one picture if the model reads pictures. Before an answer the app counts the attached ones, each as much as the first. We only say so.
- **Number size.** Where a config states nothing, the app counts 4 bytes. Most models need 2, so our lower end uses 2.

## What this does not say

Whether a model runs at all. That depends on format, kind and files, and stands in `denbox` in `data/models.json`. The app has run one GGUF model for real, a very small one.
