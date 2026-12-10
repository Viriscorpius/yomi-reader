import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium, webkit, expect } from "@playwright/test";

let browser, server, base, workerOverride;
const prefix = "/yomi-reader/";
const engineName = process.env.PWA_BROWSER_ENGINE || "chromium";
const mime = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
before(async () => {
  server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!path.startsWith(prefix) || path.includes("..")) { res.writeHead(404).end(); return; }
    const file = path.slice(prefix.length) || "index.html";
    try {
      const bytes = file === "sw.js" && workerOverride ? workerOverride : await readFile(join(process.cwd(), "dist", file));
      res.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream" }).end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}${prefix}`;
  browser = process.env.PWA_BROWSER_ENGINE === "webkit"
    ? await webkit.launch({ headless: true })
    : await chromium.launch({ channel: process.env.PWA_BROWSER_CHANNEL || (process.platform === "win32" ? "msedge" : undefined), headless: true });
  await mkdir("test-results", { recursive: true });
});
after(async () => {
  await browser?.close();
  await new Promise((resolve) => server ? server.close(resolve) : resolve());
});

async function noOverflow(page, label) {
  const size = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
  if (size.content > size.viewport + 1) {
    console.log(label, await page.evaluate(() => [...document.querySelectorAll("body *")]
      .map((element) => ({ tag: element.tagName, class: element.className?.baseVal ?? element.className, right: Math.round(element.getBoundingClientRect().right), width: Math.round(element.getBoundingClientRect().width) }))
      .filter((element) => element.right > innerWidth + 1).slice(0, 15)));
    await page.screenshot({ path: `test-results/${engineName}-overflow-${label.replace(/[^a-z0-9]/gi, "-")}.png` });
  }
  assert.ok(size.content <= size.viewport + 1, `${label}: ${size.content}px content exceeds ${size.viewport}px screen`);
}

for (const [name, width, height, touch] of [
  ["pc", 1440, 900, false], ["iphone", 390, 844, true],
  ["android", 412, 915, true], ["ipad", 768, 1024, true],
  ["ipad-landscape", 1024, 768, true], ["phone-landscape", 844, 390, true],
  ["small-phone", 320, 568, true],
]) {
  test(`${name}: library, reader lookup, settings and navigation fit`, async () => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(base);
      await page.locator(".book-main").first().waitFor();
      await noOverflow(page, `${name} library`);
      await page.getByRole("navigation").getByRole("button", { name: "Reader", exact: true }).click();
      const word = page.locator(".japanese-paragraph .reader-token").first();
      await word.waitFor();
      await word.click();
      await page.locator(".lookup-popover").waitFor();
      const rect = await page.locator(".lookup-popover").boundingBox();
      assert.ok(rect.x >= -1 && rect.x + rect.width <= width + 1, `${name} popup must fit horizontally`);
      assert.ok(rect.y >= -1 && rect.y + rect.height <= height + 1, `${name} popup must fit vertically`);
      await page.screenshot({ path: `test-results/${engineName}-${name}-reader.png` });
      await page.getByRole("button", { name: "Close lookup" }).click();
      await noOverflow(page, `${name} reader`);
      await page.getByRole("navigation").getByRole("button", { name: "Settings", exact: true }).click();
      await page.getByText("Ready for offline reading on this device.", { exact: true }).waitFor();
      await noOverflow(page, `${name} settings`);
      for (const name of ["Parsing", "Definitions"]) {
        await page.getByRole("button", { name, exact: true }).click();
        await page.locator(name === "Parsing" ? ".token-settings" : ".definition-page").waitFor();
        await noOverflow(page, `${name} settings`);
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

test("touch paragraph swipes toggle assistance without floating controls or accidental lookup", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.locator('.book-main').first().waitFor();
    await page.getByRole('navigation').getByRole('button', { name: 'Reader', exact: true }).click();
    const paragraph = page.locator('.paragraph-wrap').first();
    await paragraph.locator('.reader-token').first().waitFor();
    const control = await paragraph.locator('.assist-peek').boundingBox();
    assert.ok(control.width <= 1 && control.height <= 1, 'touch controls have no visual footprint');
    const cdp = engineName === 'chromium' ? await context.newCDPSession(page) : null;
    const swipe = async (dx, dy = 0) => {
      const rect = await paragraph.locator('.japanese-paragraph').boundingBox();
      const start = { x: rect.x + rect.width / 2, y: rect.y + 18 };
      if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
        for (let step = 1; step <= 4; step++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + dx * step / 4, y: start.y + dy * step / 4 }] });
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        // WebKit's Playwright API has no swipe dispatcher or constructible
        // Touch objects. Exercise the same handlers with equivalent event data.
        await paragraph.locator('.japanese-paragraph').evaluate((target, { start, dx, dy }) => {
          const point = (x, y) => ({ identifier: 1, target, clientX: x, clientY: y });
          const first = point(start.x, start.y), last = point(start.x + dx, start.y + dy);
          const dispatch = (type, touches, changedTouches) => {
            const event = new Event(type, { bubbles: true });
            Object.defineProperties(event, { touches: { value: touches }, changedTouches: { value: changedTouches } });
            target.dispatchEvent(event);
          };
          dispatch('touchstart', [first], [first]);
          dispatch('touchmove', [last], [last]);
          dispatch('touchend', [], [last]);
        }, { start, dx, dy });
      }
    };
    await swipe(90);
    await expect(paragraph.locator('.paragraph-translation')).toBeVisible();
    await expect(page.locator('.lookup-popover')).toHaveCount(0);
    await swipe(90);
    await expect(paragraph.locator('.paragraph-translation')).toHaveCount(0);
    await swipe(-90);
    await expect(paragraph.locator('.paragraph-romaji')).toBeVisible();
    await swipe(-90);
    await expect(paragraph.locator('.paragraph-romaji')).toHaveCount(0);
    await swipe(15, -80);
    await expect(paragraph.locator('.paragraph-translation, .paragraph-romaji')).toHaveCount(0);
    await page.getByRole('button', { name: 'Pen mode', exact: true }).click();
    await swipe(90);
    await expect(paragraph.locator('.paragraph-translation, .paragraph-romaji')).toHaveCount(0);
  } finally { await context.close(); }
});

test("desktop assistance buttons still toggle translation and romaji", async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.locator('.book-main').first().waitFor();
    await page.getByRole('navigation').getByRole('button', { name: 'Reader', exact: true }).click();
    const paragraph = page.locator('.paragraph-wrap').first();
    await paragraph.getByRole('button', { name: 'Show translation', exact: true }).click();
    await expect(paragraph.locator('.paragraph-translation')).toBeVisible();
    await paragraph.getByRole('button', { name: 'Show romaji', exact: true }).click();
    await expect(paragraph.locator('.paragraph-romaji')).toBeVisible();
  } finally { await context.close(); }
});

test("offline reload preserves a new reading and supports dictionary and vocabulary", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(15000);
    await page.goto(base);
    await page.locator(".book-main").first().waitFor();
    await page.getByRole("navigation").getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByText("Ready for offline reading on this device.", { exact: true }).waitFor();
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: "Add Reading", exact: true }).first().click();
    await page.getByLabel("Title", { exact: true }).fill("Offline test reading");
    await page.locator("textarea").first().fill("日本の学校で本を読みます。");
    await page.getByRole("button", { name: "Add to Library", exact: true }).click();
    await page.locator(".japanese-paragraph .reader-token").first().click();
    await page.locator(".meaning-line").waitFor();
    await page.getByRole("button", { name: "Save word", exact: true }).click();
    await page.getByRole("navigation").getByRole("button", { name: "Library", exact: true }).click();
    await page.reload();
    await page.getByRole("heading", { name: "Offline test reading", exact: true }).waitFor();
    await page.locator(".book-main").filter({ hasText: "Offline test reading" }).click();
    await page.getByRole("navigation").getByRole("button", { name: "Vocabulary", exact: true }).click();
    await page.locator(".vocab-row").first().waitFor();
  } finally { await context.close(); }
});

test("a new release waits for Reload to update and preserves the library", async () => {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.locator(".book-main").first().waitFor();
    await page.getByRole("navigation").getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByText("Ready for offline reading on this device.", { exact: true }).waitFor();
    const original = await page.evaluate(async () => ({
      worker: navigator.serviceWorker.controller.scriptURL,
      caches: await caches.keys(),
    }));
    workerOverride = (await readFile(join(process.cwd(), "dist", "sw.js"), "utf8"))
      .replace(/const VERSION = "[^"]+";/, 'const VERSION = "browser-update-test";');
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
    await page.getByRole("button", { name: "Reload to update", exact: true }).waitFor();
    assert.ok((await page.evaluate(() => caches.keys())).some((key) => original.caches.includes(key)), "old release remains while update waits");
    await page.getByRole("button", { name: "Reload to update", exact: true }).click();
    await page.locator(".book-main").first().waitFor();
    const keys = await page.evaluate(() => caches.keys());
    assert.ok(keys.some((key) => key.endsWith(":browser-update-test")));
    assert.ok(original.caches.every((key) => !keys.includes(key)), "previous app cache removed after activation");
  } finally { workerOverride = undefined; await context.close(); }
});
