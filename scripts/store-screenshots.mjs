#!/usr/bin/env node
/**
 * Renders the Store/Screenshots stories at App Store sizes into
 * fastlane/screenshots/<locale>/, ready for `fastlane ios upload_screenshots`.
 *
 *   npm run screenshots
 *
 * Uses the web Storybook: an already running one on port 6006, or one it
 * starts and stops itself. File names sort in listing order, and fastlane
 * works out the device slot from each image's pixel size.
 */
import { spawn } from 'node:child_process';
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const locale = 'en-US';
const outDir = path.join(root, 'fastlane', 'screenshots', locale);
const origin = 'http://localhost:6006';
const storyPrefix = 'store-screenshots--';

/** Canvas in points and its pixel density; width x height x scale is what Apple asks for. */
const DEVICES = [
  { key: 'iphone-6.9', width: 440, height: 956, scale: 3 }, // 1320 x 2868
  { key: 'ipad-13', width: 1032, height: 1376, scale: 2 }, // 2064 x 2752
];

/**
 * Long enough for the logo on the You tab to finish waking into its face, and
 * clear of the moments the mock Bots blink.
 */
const SETTLE_MS = 2150;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function storyIndex() {
  const response = await fetch(`${origin}/index.json`);
  if (!response.ok) throw new Error(`Storybook answered ${response.status}`);
  return (await response.json()).entries;
}

async function ensureStorybook() {
  try {
    await storyIndex();
    return null;
  } catch {
    // Not running: start one for the length of this script.
  }
  console.log('Starting Storybook…');
  // Its own process group, so stopping it also stops the server npx starts.
  const child = spawn('npx', ['storybook', 'dev', '-p', '6006', '--ci'], {
    cwd: root,
    stdio: 'ignore',
    detached: true,
  });
  for (let attempt = 0; attempt < 90; attempt++) {
    await sleep(2000);
    try {
      await storyIndex();
      return child;
    } catch {
      // Still starting.
    }
  }
  process.kill(-child.pid);
  throw new Error('Storybook did not start within three minutes.');
}

const started = await ensureStorybook();
try {
  const stories = Object.values(await storyIndex())
    .filter((entry) => entry.type === 'story' && entry.id.startsWith(storyPrefix))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (stories.length === 0) throw new Error('No Store/Screenshots stories found.');

  // Start clean, so a shot removed from the stories is removed from the listing too.
  await mkdir(outDir, { recursive: true });
  for (const file of await readdir(outDir)) {
    if (file.endsWith('.png')) await rm(path.join(outDir, file));
  }

  const browser = await chromium.launch();
  for (const device of DEVICES) {
    const page = await browser.newPage({
      viewport: { width: device.width, height: device.height },
      deviceScaleFactor: device.scale,
    });
    const failures = [];
    page.on('pageerror', (error) => failures.push(String(error)));
    for (const story of stories) {
      await page.goto(`${origin}/iframe.html?id=${story.id}&viewMode=story`);
      await page.waitForSelector('#storybook-root > *', { timeout: 120000 });
      await sleep(SETTLE_MS);
      const file = `${device.key}_${story.id.slice(storyPrefix.length)}.png`;
      await page.screenshot({ path: path.join(outDir, file) });
      console.log(`${file}  ${device.width * device.scale}x${device.height * device.scale}`);
    }
    await page.close();
    if (failures.length > 0) {
      throw new Error(`A story threw while rendering:\n${failures.join('\n')}`);
    }
  }
  await browser.close();
  console.log(`\nWrote ${stories.length * DEVICES.length} images to ${path.relative(root, outDir)}`);
} finally {
  if (started) process.kill(-started.pid);
}
