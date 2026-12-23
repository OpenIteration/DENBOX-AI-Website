// How much memory does a model need, and does it fit? Used by the tests now and by the calculator page later.
// Only arithmetic: reads nothing, sends nothing, keeps nothing. Where each number comes from: docs/FIT.md.
// 1 GB is 1,073,741,824 bytes here, as in the app and in "a Mac with 16 GB".
export const GB = 2 ** 30;

/** The rule of the released app, version 0.16.0: estimate() and compatibility() in its models.py. */
export const APP = Object.freeze({ version: '0.16.0', context: 8192, weights: 1.08, work: 1, share: 0.8, bytesPerNumber: 2 });
/** Working space at least, in GB: what two measured models used beyond their weights and a short conversation. */
export const LEAST_WORK = 0.1;

const known = (v) => Number.isInteger(v) && v > 0 && v < 1e7;          // the app believes the same numbers of a config
const size = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** One decimal, rounded as Python does it: exact halves go to the even digit. Otherwise a model at the limit could get another answer than in the app. */
export function oneDecimal(x) {
  const n = Math.floor(x * 10);
  return Number.isInteger(x * 4) && !Number.isInteger(x * 2) ? (n % 2 ? n + 1 : n) / 10 : Number(x.toFixed(1));
}

/** Space for one token of the conversation in one layer, in bytes, or null. A key and a value for every head. */
function perToken(a) {
  const head = known(a.headSize) ? a.headSize : known(a.hiddenSize) && known(a.heads) ? Math.floor(a.hiddenSize / a.heads) : 0;
  return head && known(a.kvHeads) ? 2 * a.kvHeads * head * APP.bytesPerNumber : null;
}

/** Exactly the figure the app shows as "Memory while answering". What a config leaves out counts as nothing there. */
export function appNeed(model, context = APP.context) {
  const a = model.architecture ?? {}, each = perToken(a);
  const weights = size(model.downloadBytes) ? model.downloadBytes / GB : 0;
  return oneDecimal(weights * APP.weights + (each && known(a.layers) ? each * a.layers * context / GB : 0) + APP.work);
}

/** Whether the app lets you download the model on a Mac with this much memory, as far as memory is concerned. */
export const appAllows = (model, memory) => !(appNeed(model) > memory * APP.share);

function conversation(a, context) {
  const each = perToken(a);
  if (!each || !known(a.layers) || a.compressedCache) return { low: 0, high: null };
  // Layers with a window keep only the last part of the conversation, if the engine makes use of it. The app counts them in full.
  const spared = known(a.window) && known(a.windowLayers) ? Math.min(a.windowLayers, a.layers) * Math.max(0, context - a.window) : 0;
  return { low: each * (a.layers * context - spared) / GB, high: each * a.layers * context / GB };
}

/**
 * model: an entry of data/models.json. memory: of the Mac, in GB. context: length of the conversation in tokens.
 * Returns every part as a range in GB. high is null if nobody can say. verdict:
 *   fits: even the careful upper end, which is the app's own figure, stays within the limit
 *   tight: only the lower end does. The app does not offer such a model
 *   over: not even the lower end does
 *   unknown: the upper end is not known
 */
export function estimate({ model, memory, context = APP.context }) {
  const a = model.architecture ?? {}, tokens = known(a.contextLimit) ? Math.min(context, a.contextLimit) : context;
  const parts = [
    { id: 'weights', low: size(model.weightBytes) ? model.weightBytes / GB : 0, high: size(model.downloadBytes) ? model.downloadBytes * APP.weights / GB : null },
    { id: 'conversation', ...conversation(a, tokens) },
    { id: 'work', low: LEAST_WORK, high: APP.work },
  ];
  const low = parts.reduce((n, p) => n + p.low, 0), high = parts.some((p) => p.high === null) ? null : oneDecimal(parts.reduce((n, p) => n + p.high, 0));
  const limit = memory * APP.share;
  return {
    parts, low, high, limit, headroom: memory - limit, context: tokens, shortened: tokens < context,
    verdict: low > limit ? 'over' : high === null ? 'unknown' : high > limit ? 'tight' : 'fits',
    notCounted: model.capabilities && model.capabilities.pictures !== 'no' ? ['pictures'] : [],
  };
}
