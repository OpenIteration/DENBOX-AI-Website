# The memory estimate

`assets/fit.mjs` answers: how much memory does a model need, and does that fit this Mac? It describes the **released app, version 0.16.0** (commit `c84a02c`). It is an estimate, not a measurement. `node tools/fit.mjs <clone of the app>` runs the app’s own functions with the same models and names every difference.

1 GB is 1,073,741,824 bytes in all results, as in the app and in “a Mac with 16 GB”. Sizes in `data/models.json` are in bytes.

## Where the numbers come from

| Part | Lower end | Upper end | Source in the app |
| --- | --- | --- | --- |
| Weights | size of the weight files | size of all downloaded files × 1.08 | `estimate()` in `models.py`; the size is `info['size']` from `details()` |
| Conversation | the same, but layers with a window count only the window | 2 × layers × key-value heads × head size × 2 bytes × tokens | `estimate()`. Head size is `head_dim`, or hidden size ÷ heads |
| Work | 0.1 GB | 1 GB | upper end: `estimate()`. Lower end: see below |
| Limit | | 80% of the Mac’s memory, or a lower limit that a person types | `compatibility()` in `models.py`. The other 20% is the headroom for macOS and other apps |

The upper end, rounded to one decimal, is exactly the app’s figure “Memory while answering”. So **fits** means: the app offers the model, as far as memory is concerned. **Tight** means: only the lower end fits, and the app does not offer it. **Over** means: not even the lower end fits. **Unknown** means: the upper end cannot be calculated.

The app decides with a conversation of 8,192 tokens. Another length changes our range, but not the app’s decision (`appAllows`).

**Lower end of the work.** `docs/BENCHMARKS.md` of the app has two measurements: Qwen3-1.7B used 1.2 GB at most, Qwen3-VL-4B 3.3 GB. They count 1 GB as 1,000,000,000 bytes, because `modelcheck.py` divides by that number. In our unit that is 1.1 and 3.1 GB. Less the weights and a short conversation, 0.1 to 0.2 GB remain. Two small models on one Mac are little evidence, so the lower end is only a hint.

## A limit for GPU memory

Some people set a limit for the memory that the graphics part may use, for example with PerfLimiter. It can be typed, but nobody has to. **The released app does not know this limit.** `app` in the result therefore says what the app does without it.

- **One memory.** A Mac with Apple silicon has one memory for processor and graphics. A limit of 36 GB on a Mac with 48 GB is a part of the 48, not 36 more. The smaller of the two numbers counts: 80% of the memory, or the typed limit. A higher limit adds nothing.
- **Weights count once.** They lie in the shared memory and are not counted a second time for the graphics part.
- **Empty is not zero.** Without a typed limit the 80% rule applies. A typed 0 means 0, so nothing fits. The note `ceiling-zero` lets a page explain that an empty field was probably meant.
- **Unclear is not zero either.** `amount()` calls text such as “-5”, “lots” or “1e3” invalid.
- **Memory not known.** Then nothing is said to fit. If the lower end is already above the typed limit, the answer is still “over”.

macOS has a limit of its own for graphics memory. Neither the app nor the website reads it.

## Missing details

`missing` names what the publisher does not state. Without a size or without layers, the upper end is unknown. If only the number of key-value heads is missing, the range goes from one shared head to one for each head. The app says “unknown” if a size is missing, but it counts the conversation as nothing if layers or heads are missing. It can therefore offer a model that we call “tight” or “unknown”.

## Compared with the app

Figures of the app’s own code, 8,192 tokens and 32,768 tokens:

| Model | Kind | App | Our range | App, long | Our range, long |
| --- | --- | --- | --- | --- | --- |
| Qwen3 1.7B, 4-bit | small | 2.9 | 1.9 to 2.9 | 5.5 | 4.5 to 5.5 |
| Llama 3.3 70B, 4-bit | large | 43.4 | 39.6 to 43.4 | 50.9 | 47.1 to 50.9 |
| Qwen3 30B A3B, 4-bit | mixture of experts | 19.0 | 16.8 to 19.0 | 21.3 | 19.1 to 21.3 |
| gpt-oss 20B, 4-bit | mixture of experts, window in half of the layers | 13.5 | 11.5 to 13.5 | 14.7 | 12.1 to 14.7 |
| Gemma 3 4B, 4-bit | config without heads | 4.5 | 3.3 to unknown | 4.5 | 3.3 to unknown |

- **Mixture of experts.** All weights stay in memory, also those of experts that are not used for a word. The number of experts changes nothing.
- **Missing details.** If a config does not state layers or heads, the app counts the conversation as nothing. Its figure for Gemma 3 4B therefore does not grow with the conversation. We say “unknown”.
- **Compressed conversation.** DeepSeek-V2 stores it in another way. The app uses the usual formula, we say “unknown”. The app refuses that model anyway, because its folder contains program code.
- **Longer than the model allows.** The formula of the app does not check it. We stop at the limit of the model and say so.
- **Pictures.** The app does not count them. Our result names them under `notCounted`.
- **Number size.** Both assume 2 bytes per number in the conversation, also where a config states nothing.
- **A second formula.** Checking a folder that is already on the Mac (`doctor.py`) uses weights × 1.15 + 1.5 GB and leaves the conversation out. The website uses the formula for downloads.

## Planned, not released

A later version of the app is meant to show a range itself. It is being written and may change. As it stands, it adds a part for one picture, starts the work at 0.2 GB, and uses a limit from PerfLimiter if one is connected. Then a limit above 80% of the memory also counts, but at least 4 GB or 10% stay with macOS. Here it does not, because the released app keeps to 80%. For Qwen3-VL 4B its upper end is about 1.2 GB higher than today’s figure, because of the picture. Nothing of this may appear on the website as available.

## What this does not say

Whether a model runs at all. That depends on format, kind and files, and stands in `denbox` in `data/models.json`. The app has no estimate for GGUF files, because it cannot run them.
