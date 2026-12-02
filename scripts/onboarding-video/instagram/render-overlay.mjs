import { chromium } from 'playwright-core';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const [,, cfgPath, outDir] = process.argv;
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const p = await b.newPage({ viewport: { width: 360, height: 783 }, deviceScaleFactor: 2 });
await p.goto('file://' + join(dirname(fileURLToPath(import.meta.url)), 'overlay.html'));
await p.waitForFunction(() => window.ready === true);
const n = Math.ceil(cfg.dur * cfg.fps);
for (let i = 0; i < n; i++) {
  await p.evaluate(([t, c]) => window.render(t, c), [i / cfg.fps, cfg]);
  await p.screenshot({ path: `${outDir}/f${String(i).padStart(4, '0')}.png`, omitBackground: true, clip: { x: 0, y: 0, width: 360, height: 783 } });
}
await b.close();
