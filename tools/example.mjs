// Runs the check of the released app on the worked example of the tour: it must name the source and object to nothing.
//   node tools/example.mjs <folder with a clone of OpenIteration/DENBOX-AI>        Needs python3
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { written } from './lib/example.mjs';

const folder = process.argv[2];
if (!folder) { console.error('Usage: node tools/example.mjs <clone of OpenIteration/DENBOX-AI>'); process.exit(2); }
const read = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const { source } = read('claims'), e = read('example');
// The check and the program files beside it, some of which it reads at its start, all from the released commit, in a folder of their own
const own = mkdtempSync(path.join(tmpdir(), 'example-'));
process.on('exit', () => rmSync(own, { recursive: true, force: true }));
const git = (...args) => execFileSync('git', ['-C', folder, ...args], { maxBuffer: 1e8 });
for (const name of git('ls-tree', '--name-only', source.commit).toString().split('\n').filter((n) => /^\w+\.py$/.test(n))) writeFileSync(path.join(own, name), git('show', `${source.commit}:${name}`));
const page = { name: e.file, ext: '.pdf', page: e.passage.page, text: [e.passage.title, ...e.passage.sentences].join('\n') };
const run = (answer) => execFileSync('python3', ['-I', '-c', 'import json,runpy,sys\nv=json.load(sys.stdin);print(runpy.run_path(sys.argv[1],run_name="knowledge")["finished"](v["answer"],v["found"]))', path.join(own, 'knowledge.py')],
  { encoding: 'utf8', input: JSON.stringify({ answer, found: [page] }) }).trim();
const good = written(e), bad = [];
if (run(good) !== `${good}\n\n**Sources**\n\n- [1] ${e.file}, page ${e.passage.page}`) bad.push(`The app would show this differently:\n${run(good)}`);
if (!run('The deadline is 2 April 2027 [1].').includes('Not found in the cited passages')) bad.push('The app no longer objects to a wrong number');
if (!run('The passages do not say it.').includes('This answer cites no passage. Passages looked at: ')) bad.push('The app no longer says that an answer cites nothing');
console.log(bad.length ? bad.join('\n') : `OK: the check of ${source.tag} names the source of the example and has no objection.`);
process.exitCode = bad.length ? 1 : 0;
