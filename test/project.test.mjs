import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { compare, exists, look } from '../tools/links.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), releases = await collect({ snapshot: given.snapshot, approved: given.approved }), APP = 'OpenIteration/DENBOX-AI', WEB = `${APP}-Website`;
const build = (change = () => {}) => { const project = structuredClone(given.project); change(project.repositories); return buildSite({ ...given, project, releases }); };
const part = (files, id) => files['project/index.html'].split(`<h2 id="${id}">`)[1].split('<h2')[0].split('<h3')[0];

test('security: first the warning, then only a way that exists', () => {
  const now = part(build(), 'report-a-security-problem');
  assert.ok(now.indexOf('Don’t describe a security problem in public') < now.indexOf('<ol>')); assert.match(now, /“Security contact”\. Write no details/); assert.match(now, /The button was not there on \d+ \w+ 20\d\d\. If you see it, use it/);
  assert.doesNotMatch(now, /advisories\/new|mailto:|@/); assert.match(now, /Is it about this website\?<\/strong> Use the same way/); assert.equal(now.split('<li>').length, 4); assert.doesNotMatch(now, /has no|not switched on/);
  const later = part(build((r) => { r[APP].privateReporting = true; }), 'report-a-security-problem');
  assert.match(later, /security\/advisories\/new/); assert.doesNotMatch(later, /Security contact|button was not there/); assert.match(later, /Don’t describe a security problem in public/);
  assert.match(build()['help/index.html'], /Is something wrong on this website\?<\/strong> Write it on the <a href="https:\/\/github\.com\/OpenIteration\/DENBOX-AI-Website\/issues"/);
  assert.throws(() => build((r) => { r[APP].files['SECURITY.md'] = false; }), /no SECURITY\.md/);
});
test('a missing guide is named as missing and never linked', () => {
  assert.match(part(build(), 'take-part'), /The Mac app has no written guide for contributors yet/); assert.match(part(build(), 'take-part'), /href="https:\/\/github\.com\/OpenIteration\/DENBOX-AI-for-Windows\/blob\/main\/CONTRIBUTING\.md"/); assert.doesNotMatch(Object.values(build()).join(), /DENBOX-AI\/blob\/main\/CONTRIBUTING\.md|SUPPORT\.md|CODE_OF_CONDUCT/);
  const later = build((r) => { r[APP].files['CONTRIBUTING.md'] = true; }); assert.match(part(later, 'take-part'), /DENBOX-AI\/blob\/main\/CONTRIBUTING\.md/); assert.doesNotMatch(part(later, 'take-part'), /no written guide/);
  assert.match(part(build((r) => { r[`${APP}-for-Windows`].files['CONTRIBUTING.md'] = false; }), 'take-part'), /The Windows app has no written guide/);
  assert.deepEqual(judgeSite({ files: later, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }), []);
});
test('every page leads to the source, the license and the private way', () => {
  for (const [f, html] of Object.entries(build()).filter(([n]) => n.endsWith('.html'))) for (const a of [`https://github.com/${APP}"`, `https://github.com/${WEB}"`, `https://github.com/${APP}/blob/main/LICENSE"`, 'project/#report-a-security-problem"']) assert.ok(html.split('<footer>')[1].includes(a), `${f}: ${a}`);
});
test('the comparison with GitHub notices what changed there', async () => {
  const said = given.project.repositories[WEB], ask = (more = {}) => async (p) => ({ status: 404, json: null, ...{ [`repos/${WEB}`]: { status: 200, json: { license: { spdx_id: 'MIT' }, has_issues: true, has_discussions: false } }, [`repos/${WEB}/private-vulnerability-reporting`]: { status: 200, json: { enabled: false } }, [`repos/${WEB}/git/trees/HEAD?recursive=1`]: { status: 200, json: { tree: [{ path: 'LICENSE' }] } }, ...more }[p] });
  const real = (more) => look(WEB, Object.keys(said.files), ask(more));
  assert.deepEqual(compare(WEB, said, await real()), []);
  assert.match(compare(WEB, said, await real({ [`repos/${WEB}/private-vulnerability-reporting`]: { status: 200, json: { enabled: true } } })).join(), /privateReporting is true/);
  assert.match(compare(WEB, said, await real({ [`repos/${WEB}/git/trees/HEAD?recursive=1`]: { status: 200, json: { tree: [{ path: 'LICENSE' }, { path: '.github/CONTRIBUTING.md' }] } } })).join(), /CONTRIBUTING\.md is true/);
  await assert.rejects(real({ [`repos/${WEB}`]: { status: 403 } }), /403/);
  assert.ok(exists({ status: 200 })); assert.ok(exists({ status: 302, next: 'https://github.com/login?return_to=x' })); assert.ok(!exists({ status: 404 })); assert.ok(!exists({ status: 302, next: 'https://example.org/login?' }));
});
