// The browsers a browser test runs in. ENGINES chooses them, for example ENGINES=firefox,edge, and ONLY picks one of those.
// flat is Chromium without WebGL, for the still pictures a computer without 3D gets.
// Chromium and WebKit without a word, as on a developer's Mac. Edge is Microsoft's own build of Chromium.
/** Chrome stays unseen, and keeps away from the keychain and the passwords of the person at the computer. Every test that starts it passes these. */
export const QUIET = ['--headless=new', '--use-mock-keychain', '--password-store=basic'];
/** chromium: how to start Chromium, which differs between the tests. Returns [name, browser type, launch options]. */
export function engines(playwright, chromium = { channel: 'chrome' }, env = process.env) {
  const known = { chromium: ['chromium', { args: QUIET, ...chromium }], webkit: ['webkit', {}], firefox: ['firefox', {}], edge: ['chromium', { args: QUIET, channel: 'msedge' }],
    flat: ['chromium', { ...chromium, args: [...QUIET, '--disable-3d-apis'] }] };
  const names = (env.ENGINES || 'chromium,webkit').split(',').map((n) => n.trim());
  const wrong = [...names, ...env.ONLY ? [env.ONLY] : []].filter((n) => !Object.hasOwn(known, n));
  // A name that is mistyped must not make a test pass without looking at anything.
  if (wrong.length) throw new Error(`unknown browser: ${wrong.join()}`);
  const chosen = names.filter((n) => !env.ONLY || n === env.ONLY);
  if (!chosen.length) throw new Error(`no browser left: ENGINES=${names.join()} ONLY=${env.ONLY}`);
  // The name is what a test prints. Only WebKit is treated differently anywhere, so Edge can keep its own name.
  return chosen.map((n) => [n, playwright[known[n][0]], known[n][1]]);
}
