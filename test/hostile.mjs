// Made-up hostile text for the tests. "evil.example" cannot exist (RFC 2606).
export const WORDS = [
  'evil"><img src=x onerror="window.hit=1"><script>window.hit=1</script>', "evil' onmouseover='window.hit=1' x='", 'evil</title></script></svg><iframe src="https://evil.example/">', '[evil](javascript:window.hit=1) ![x](https://evil.example/t.gif)', 'https://evil.example/"><script>window.hit=1</script>',
];
export const ADDRESSES = [
  'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', ' javascript:alert(1)', 'data:text/html,x', 'vbscript:x', 'blob:https://github.com/x', 'file:///etc/passwd', 'http://github.com/OpenIteration/DENBOX-AI/', '//evil.example/x', '\\\\evil.example\\x', '/\\evil.example', 'https:evil.example', 'https:/github.com/x',
  'https://', 'https://[', 'https://%zz/', 'https://evil.example/', 'https://github.com.evil.example/', 'https://github.com@evil.example/', 'https://name:word@github.com/x', 'https://github.com:8443/x', 'https://GITHUB.com/x', 'https://github.com\\@evil.example/', 'https://github.com/x"onmouseover="alert(1)', 'https://github.com/a/../../b', 'https://github.com/a\u202eb', 'https://g\u0456thub.com/x', 'https://github.com/<b>', 'ftp://github.com/x', '', '?x', 'x y',
];
/** The same data once for every text in it, with this one text replaced. */
export function* poison(data, words) {
  const spots = []; (function walk(x, at) { if (typeof x === 'string') spots.push(at); else if (x && typeof x === 'object') for (const k of Object.keys(x)) walk(x[k], [...at, k]); })(data, []);
  for (const at of spots) { const copy = structuredClone(data); let x = copy; for (const k of at.slice(0, -1)) x = x[k]; x[at.at(-1)] = words; yield [`.${at.join('.')}`, copy]; }
}
