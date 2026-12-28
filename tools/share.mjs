// Draws assets/share.png, the picture that other websites show next to a link, from design/share.svg. Only after a change of the drawing.
// The letters are Inter (SIL Open Font License 1.1). Only their picture is published, not the font.
//   WEB_TOOLS=<folder with playwright> FONT=<Inter as .woff2> node tools/share.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { QUIET } from '../test/engines.mjs';

const { chromium } = createRequire(path.join(process.env.WEB_TOOLS ?? '.', 'x.js'))('playwright');
const browser = await chromium.launch({ channel: 'chrome', args: QUIET }), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const font = readFileSync(process.env.FONT).toString('base64');
await page.setContent(`<style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{margin:0}svg{display:block}</style>${readFileSync(new URL('../design/share.svg', import.meta.url), 'utf8')}`);
if (!await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('700 36px Inter') && [...document.fonts].some((f) => f.status === 'loaded'); })) throw new Error('the font did not load');
const png = await page.screenshot(), kept = [png.subarray(0, 8)]; await browser.close();
// Only the parts a picture needs: nothing about the program or the day.
for (let at = 8; at < png.length;) { const size = png.readUInt32BE(at) + 12; if (['IHDR', 'IDAT', 'IEND'].includes(png.toString('latin1', at + 4, at + 8))) kept.push(png.subarray(at, at + size)); at += size; }
writeFileSync(new URL('../assets/share.png', import.meta.url), Buffer.concat(kept));
