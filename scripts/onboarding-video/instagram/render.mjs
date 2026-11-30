import { chromium } from 'playwright-core';
const [,, outDir, fps = '30', only] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 360, height: 783 }, deviceScaleFactor: 2 });
await p.goto('file://' + process.cwd() + '/index.html');
await p.waitForFunction(() => window.ready === true);
await p.waitForTimeout(300);
const dur = await p.evaluate(() => window.DUR);
const times = only ? only.split(',').map(Number) : Array.from({ length: Math.round(dur * +fps) }, (_, i) => i / +fps);
let i = 0;
for (const t of times) {
  await p.evaluate((t) => window.render(t), t);
  await p.screenshot({ path: `${outDir}/f${String(i).padStart(4, '0')}.png`, clip: { x: 0, y: 0, width: 360, height: 783 } });
  i++;
}
await b.close();
