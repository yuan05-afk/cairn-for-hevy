/** Takes pictures of the running site: tsx e2e/look.ts <folder> [who] */
import { chromium } from "playwright";
const [dir = ".dev/shots", who = "steady-kg"] = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, width, height] of [["phone", 390, 844], ["desk", 1280, 800]] as const) {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(name, m.type(), m.text().slice(0, 300)); });
  p.on("pageerror", (e) => console.log(name, "PAGE ERROR", e.message.slice(0, 300)));
  await p.goto("http://localhost:4200/"); await p.waitForLoadState("networkidle").catch(() => {});
  await p.screenshot({ path: `${dir}/${name}-1-front.png` });
  await p.screenshot({ path: `${dir}/${name}-2-front-full.png`, fullPage: true });
  await p.getByRole("link", { name: "Connect Hevy" }).first().click();
  await p.getByRole("link", { name: who, exact: true }).click();
  await p.waitForURL("http://localhost:4200/");
  await p.getByRole("heading", { level: 1, name: /been to|starts here/ }).waitFor({ timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${dir}/${name}-3-mountain.png` });
  const been = p.getByRole("button", { name: /You have been here/ }).first();
  if (await been.count()) { await been.click(); await p.waitForTimeout(1400); await p.screenshot({ path: `${dir}/${name}-4-book.png` }); }
  await p.goto("http://localhost:4200/letters/new?lift=bench&at=60"); await p.waitForTimeout(500);
  await p.screenshot({ path: `${dir}/${name}-5-write.png` });
  await p.goto("http://localhost:4200/you"); await p.waitForTimeout(300);
  await p.screenshot({ path: `${dir}/${name}-6-you.png`, fullPage: true });
  await c.close();
}
await b.close();
