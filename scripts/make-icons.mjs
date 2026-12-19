// Renders the app icons (PWA + Android source image) from public/icons/icon.svg. Run: npm run icons
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

// Uses the Playwright that is installed (globally or locally); it is not a project dependency.
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const svg = fs.readFileSync(path.join(root, 'public/icons/icon.svg'), 'utf8');
const square = svg.replace('rx="112"', 'rx="0"');
const browser = await chromium.launch();
const page = await browser.newPage();
async function render(markup, size, out, padding = 0) {
  await page.setViewportSize({ width: size, height: size });
  const inner = size - padding * 2;
  await page.setContent(`<body style="margin:0;background:${padding ? '#5B3FD9' : 'transparent'}"><div style="padding:${padding}px;width:${inner}px;height:${inner}px">${markup.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body>`);
  await page.screenshot({ path: path.join(root, out), omitBackground: !padding });
}
await render(svg, 192, 'public/icons/icon-192.png');
await render(svg, 512, 'public/icons/icon-512.png');
await render(square, 512, 'public/icons/icon-maskable-512.png', 64);
await render(square, 1024, 'assets/icon-only.png');
await render(square, 1024, 'assets/icon-foreground.png', 160);
await browser.close();
console.log('icons written');
