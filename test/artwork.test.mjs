// The mascot's artwork is not under the MIT License. design/ARTWORK-LICENSE.md lists every file that shows him.
// A picture, film, sound or model that is neither in that list nor known here as one without him fails. So does a file that has his drawing inside.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { root } from '../tools/stage.mjs';

const NOTICE = 'design/ARTWORK-LICENSE.md', skip = !existsSync(path.join(root, 'design/mascot-awake.svg')) && 'his drawings are not in this copy';
const hash = (b) => createHash('sha256').update(b).digest('hex');
/** Somebody looked at these: he is not in them. With their checksums, so that a new picture under an old name is looked at again. */
const WITHOUT_HIM = {
  'assets/icon-plain.svg': 'a334e3abf867222f881579d22e1b6acab41ed6c1caa815e879148e51e432001f',
  'assets/lamp-dark-1600.webp': 'd6dc62b73ea4dfc36f08bec27fe71d3bf6609d383e23f48fc93f824a678d673e',
  'assets/lamp-dark-800.webp': '285b51d945f594e68c3e841f912d5f96196c1a40898c5f77e23c4a3352b163f1',
  'assets/lamp-light-1600.webp': '25b1e099a3e193096eeb8299d186d88d655654df8c4713ed06e586dc0bd193a7',
  'assets/lamp-light-800.webp': '7ae3849817eb2ea0a1e9b7f41c8501c3e59bb54e97f7e9a32130c7f3bfecc226',
  'assets/share.png': '4018f0717ea3448225efb9501e213bad0b882e55622b700b1c5176d575f44919',
  'assets/world-chat-tall.webp': 'bdfae17970e25ec923afa82d597704a9f9e30b2931b44fc0c80651f116609724',
  'assets/world-chat-wide.webp': 'cf93e4063a7ee748cfcf849a7aac7c3867c1f070b1c0acadd52d1e3c423183ed',
  'assets/world-documents-tall.webp': 'fbf81cb13a9d15bb6c2b433f0b187781938bef8fcd1fd424264db61021c439e1',
  'assets/world-documents-wide.webp': 'd1d0f417d22a6af2089118c70364cff1c2dedccba93bca23bafd4110ec888e7f',
  'assets/world-mountains-tall.webp': '4f4eb5eb5dd8706f548c363c4f3e2dad23c7a12518207bf5fed131efae600d30',
  'assets/world-mountains-wide.webp': 'cdb92e82cf9dd967fd02e5f8c3ec45f31e02374a648cde87302a329bfdc66b35',
  'assets/world-rings-tall.webp': '2e74e03dc15546212c2688d1cf5c51abe2c992ecda76a7fba6e39bc38419e82e',
  'assets/world-rings-wide.webp': '2be1a9bdcaeaa30c05a4ba38ff7d18fa3ded7b7f2ed9fb78b5d01346556548fd',
  'design/share.svg': '2fdab9fad7af4d00dade161111bfccd8e1eea3e22b8b7ec865b9d568f74b716c',
  'test/media/film.mp4': 'd2876717bb726610467934e54d80e8b6143f0226cb0aa8a9989f21d5f4f12fc7',
  'test/media/poster.webp': 'cb44373ca467cffcc10a7c893503d11115137af7a042bb176f85f8814d460108',
  'test/media/shot-dark.webp': '3ec139238b44fc41ef7518c0aee41f9239f7d6a641d56d50cf32a1fe2d168b20',
  'test/media/shot-light.webp': 'ae02458b18838d5bb825163948686430891c6a5f63467a62099bca01d5108b28',
  'test/media/unfold.m4a': '79f73019f520b005a4b99aed8b66d9e35dd287ad6a58199e2996fb691b58d714',
};
function walk(at = '') {
  return readdirSync(path.join(root, at), { withFileTypes: true }).filter((e) => !['.git', 'build', 'node_modules', '.DS_Store'].includes(e.name))
    .flatMap((e) => (e.isDirectory() ? walk(path.join(at, e.name)) : [path.join(at, e.name).split(path.sep).join('/')]));
}
const listed = (notice) => [...notice.matchAll(/^- `([^`]+)`$/gm)].map((m) => m[1]);
/** What is wrong with { path: bytes }. */
function judge(files) {
  const covered = listed(files[NOTICE].toString()), bad = covered.filter((f) => !files[f]).map((f) => `${f}: listed, but there is no such file`), flat = (b) => b.toString().replace(/\s+/g, ' ');
  // Every longer outline in his drawings, and in the list of his fins.
  const lines = new Set(covered.filter((f) => files[f] && /\.(?:svg|json)$/.test(f)).flatMap((f) => [...flat(files[f]).matchAll(/"(M[^"]{24,})"/g)].map((m) => m[1])));
  if (lines.size <= 20) bad.push('his outlines were not found');
  for (const [f, b] of Object.entries(files)) {
    if (covered.includes(f)) continue;
    const media = b.includes(0) || /\.(?:svg|png|webp|jpe?g|gif|avif|ico|icns|pdf|mp4|webm|mov|m4a|mp3|wav|glb|gltf|obj|stl|usdz|blend|riv|lottie)$/i.test(f), text = b.includes(0) ? '' : flat(b);
    if (media && WITHOUT_HIM[f] !== hash(b)) bad.push(`${f}: a picture, film, sound or model that nobody has sorted`);
    // His module is code. What it draws comes from his model, and that is listed.
    if (!['assets/denbo.mjs', 'test/media/denbo.mjs'].includes(f) && /mascot|denbo(?!x)/i.test(f) && !/\.test\.mjs$/.test(f)) bad.push(`${f}: has his name and is not listed`);
    if ([...lines].some((l) => text.includes(l))) bad.push(`${f}: has his drawing inside`);
    if (/data:(?:image|model|video)\/[\w.+-]+;base64,[A-Za-z0-9+/]{200}/.test(text)) bad.push(`${f}: has a picture inside`);
  }
  return bad;
}
const real = () => Object.fromEntries(walk().map((f) => [f, readFileSync(path.join(root, f))]));

test('every file that shows him is in the list of his notice', { skip }, () => { assert.deepEqual(judge(real()), []); });
test('a file that shows him and is not listed is noticed', { skip }, () => {
  const files = real(), wrong = (change) => { const copy = { ...files }; change(copy); return judge(copy).join('\n'); }, awake = files['design/mascot-awake.svg'], picture = files['assets/mascot-awake-dark-800.webp'];
  assert.match(wrong((f) => { f['assets/hero.webp'] = picture; }), /hero\.webp: .*nobody has sorted/);
  assert.match(wrong((f) => { f['assets/hero.dat'] = picture; }), /hero\.dat: .*nobody has sorted/);
  assert.match(wrong((f) => { f['assets/share.png'] = picture; }), /share\.png: .*nobody has sorted/);
  assert.match(wrong((f) => { f['design/robot.txt'] = awake; }), /robot\.txt: has his drawing inside/);
  assert.match(wrong((f) => { f['tools/lib/art.mjs'] = Buffer.from(`export const ART = '${/ d="(M[^"]{40,})"/.exec(awake)[1]}';`); }), /art\.mjs: has his drawing inside/);
  assert.match(wrong((f) => { f['content/home.md'] = Buffer.from(`data:image/webp;base64,${picture.toString('base64')}`); }), /home\.md: has a picture inside/);
  assert.match(wrong((f) => { f['design/mascot-new.json'] = Buffer.from('{}'); }), /mascot-new\.json: has his name/);
  assert.match(wrong((f) => { delete f['assets/icon.svg']; }), /icon\.svg: listed, but there is no such file/);
  for (const one of listed(files[NOTICE].toString())) assert.notEqual(wrong((f) => { f[NOTICE] = Buffer.from(f[NOTICE].toString().replace(`- \`${one}\`\n`, '')); }), '', `${one} may be taken off the list`);
});
test('the notice, the README and the page say the same, and the MIT text is untouched', { skip }, () => {
  const files = real(), read = (f) => files[f].toString().replaceAll('’', "'").replaceAll('{name}', readSite().mascot.name), passOn = 'You may pass on unchanged copies of DENBOX AI, of its source code and of its website with Denbo in them. Any other use of the artwork needs permission.';
  for (const f of [NOTICE, 'content/project.md']) for (const s of ["Denbo's artwork is not under the MIT License.", 'Copyright (c) 2026 Lochan Pokharel. All rights reserved.', passOn]) assert.ok(read(f).includes(s), `${f}: ${s}`);
  const readme = read('README.md'); for (const s of ["Denbo's artwork is not: Copyright (c) 2026 Lochan Pokharel, all rights reserved.", passOn, `[${NOTICE}](${NOTICE})`]) assert.ok(readme.includes(s), s);
  assert.match(read('LICENSE'), /^MIT License\n\nCopyright \(c\) 2026 Lochan Pokharel\n\nPermission is hereby granted/); assert.doesNotMatch(read('LICENSE'), /Denbo\b|artwork/i);
  // A second file with "license" in its name at the top would make GitHub show "Unknown licenses" in place of MIT.
  assert.deepEqual(Object.keys(files).filter((f) => !f.includes('/') && /licen[sc]e|copying|copyright/i.test(f)), ['LICENSE']);
});
