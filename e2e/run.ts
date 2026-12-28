/** Two people, two browsers, against the site started by `pnpm dev`. */
import assert from "node:assert/strict";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

const SITE = "http://localhost:4200", stamp = Date.now().toString(36);
const pictures = process.argv[2];
const hevy = async (path: string, body: object) => (await fetch(`http://127.0.0.1:4202/${path}`, { method: "POST", body: JSON.stringify(body) })).text();
const person = async (name: string, unit: "kg" | "lbs", workouts: object[] = []) => { const username = `${name}-${stamp}`; await hevy("add", { username, unit, workouts }); return username; };

let passed = 0, broken = 0;
const only = process.argv[3]; // part of a name, to run one step that stands alone
async function step(name: string, work: () => Promise<void>) {
  if (only && !name.includes(only)) return;
  try { await work(); passed++; console.log(`ok    ${name}`); } catch (e) { broken++; console.log(`FAIL  ${name}\n      ${(e as Error).message.split("\n").slice(0, only ? 40 : 6).join("\n      ")}`); }
}
// Steps that share nobody run side by side. The story of the two people is one line of steps, in order.
const alongside: Promise<void>[] = [];
const apart = (name: string, work: () => Promise<void>) => { alongside.push(step(name, work)); };
type Visitor = { page: Page; context: BrowserContext; got: string[]; complaints: string[] };
async function visitor(b: Browser, options: object = {}): Promise<Visitor> {
  const context = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, ...options });
  await context.addInitScript("globalThis.__name = (f) => f"); // tsx names inner functions, and the browser does not know how
  const page = await context.newPage(); page.setDefaultTimeout(12_000);
  const got: string[] = [], complaints: string[] = [];
  page.on("response", async (r) => { if (r.url().startsWith(SITE) && !/_next\/static/.test(r.url())) got.push(await r.text().catch(() => "")); });
  page.on("pageerror", (e) => complaints.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) complaints.push(m.text()); });
  return { page, context, got, complaints };
}
async function signIn(p: Page, who: string, from = "/") {
  await p.goto(SITE + from);
  await p.getByRole("link", { name: /Connect Hevy/ }).first().click();
  await p.getByRole("link", { name: who, exact: true }).click();
  await p.waitForURL((u) => u.origin === SITE);
}
const headline = (p: Page) => p.getByRole("heading", { level: 1 });
const say = async (p: Page, text: RegExp | string) => p.getByText(text).first().waitFor();
const shot = async (p: Page, name: string) => { if (pictures) { await p.waitForTimeout(1300); await p.screenshot({ path: `${pictures}/${name}.png` }); } };
const noSideways = async (p: Page) => assert.ok(await p.evaluate(() => { scrollTo(200, scrollY); const x = scrollX; scrollTo(0, scrollY); return x === 0 && document.documentElement.scrollWidth <= innerWidth + 1; }), "page scrolls sideways");

const b = await chromium.launch();
const SECRET = `You carried me up the stairs once ${stamp}`;
const dadName = await person("dad", "kg", [{ weeksAgo: 2, lifts: { bench: [{ weight_kg: 100, reps: 3 }], squat: [{ weight_kg: 60, reps: 5 }] } }]);
const kidName = await person("kid", "lbs", [{ weeksAgo: 1, lifts: { bench: [{ weight_kg: 52.16, reps: 5 }] } }]);
const dad = await visitor(b), kid = await visitor(b);
let link = "";

apart("front page: the example letter opens at 100 kg, and no words ever collide while scrolling", async () => {
  const bumps: string[] = [];
  await Promise.all([{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }].map(async (viewport) => {
    const v = await visitor(b, { viewport, deviceScaleFactor: 1 }); await v.page.goto(SITE); await v.page.getByRole("heading", { name: "Weights are places." }).waitFor();
    const add = v.page.getByRole("button", { name: "Add plates" }), off = v.page.getByRole("button", { name: "Take plates off" });
    // The link in the opening carries you there, and what you came for is all on the screen.
    const path = v.page.evaluate(() => new Promise<number[]>((done) => { const ys: number[] = []; const t = setInterval(() => ys.push(scrollY), 50); setTimeout(() => { clearInterval(t); done(ys); }, 3600); }));
    await v.page.getByRole("link", { name: "Load the bar" }).click(); const ys = await path;
    assert.ok(new Set(ys).size > 12, `jumped instead of gliding at ${viewport.width}: ${[...new Set(ys)].length} positions`); assert.ok(ys.every((y, k) => !k || y >= ys[k - 1]!), "glided back and forth");
    assert.ok(Math.abs(await v.page.locator("#try").evaluate((e) => e.getBoundingClientRect().top)) < 3, `did not land on the bar at ${viewport.width}`); assert.ok(v.page.url().endsWith("#try"));
    if (viewport.height > 700) for (const x of [add, v.page.getByRole("status").filter({ hasText: "waiting at 100" }), ...(viewport.width > 959 ? [v.page.locator(".post")] : [])]) { const r = (await x.boundingBox())!; assert.ok(r.y >= 0 && r.y + r.height <= viewport.height, `cut off at ${viewport.width}`); }
    // Its words can be read only once the page is out of the envelope.
    const readable = () => v.page.evaluate(() => { const t = document.querySelector(".post-page p")!; t.scrollIntoView({ block: "center", behavior: "instant" }); const r = document.createRange(); r.selectNodeContents(t); return [...r.getClientRects()].every((q) => [0.1, 0.5, 0.9].every((f) => t.contains(document.elementsFromPoint(q.left + q.width * f, q.top + q.height / 2).find((e) => !e.closest(".glass, nav")) ?? null))) && !t.closest("[inert]"); });
    const still = () => v.page.evaluate(() => JSON.stringify([".try-title", ".bar", ".stepper", ".stepper button", ".stepper button:last-child", ".try-lift", ".try-side", ".post", ".try", ".counts"].map((q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [q, Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)]; }).concat([["page", document.documentElement.scrollWidth, document.documentElement.scrollHeight]])));
    assert.ok(await off.isDisabled()); assert.equal(await readable(), false); await v.page.mouse.move(1, 1); await v.page.waitForFunction(() => [...document.querySelectorAll(".try .rise")].every((e) => e.matches("[data-seen]") && !e.getAnimations().length)); const before = await still();
    for (const kg of [40, 60, 80, 100]) {
      await add.evaluate((e: HTMLElement) => e.click()); await v.page.getByRole("status").filter({ hasText: kg === 100 ? "It is yours" : /sealed|waiting/ }).waitFor();
      for (const wait of [120, 400]) { await v.page.waitForTimeout(wait); assert.equal(await still(), before, `the page moved at ${kg} kg, ${viewport.width} wide`); }
    }
    assert.ok(await add.isDisabled()); await v.page.waitForTimeout(2700); assert.ok(await readable(), `the open letter cannot be read at ${viewport.width}`); assert.equal(await still(), before);
    await off.evaluate((e: HTMLElement) => e.click()); await v.page.waitForTimeout(1900); assert.equal(await readable(), false); assert.equal(await still(), before);
    // Scroll the whole scene in small steps. No two texts may ever touch, and no words may cross the plates.
    const seen = new Set<string>(), clash: string[] = [];
    for (let y = 0; y <= 3.2; y += 0.1) {
      await v.page.evaluate((to) => scrollTo({ top: to * innerHeight, behavior: "instant" }), y); await v.page.waitForTimeout(420);
      const now = await v.page.evaluate(() => {
        const box = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
        const texts = [...document.querySelectorAll(".chapter, .hero-words")].filter((e) => { const c = getComputedStyle(e), h = e.querySelector("h1 span"); return c.visibility !== "hidden" && +(h ? getComputedStyle(h).opacity : c.opacity) > 0.04; });
        const plates = [...document.querySelectorAll(".stage .layer, .top-stones")].map((e) => { const p = e.querySelector(".plate"), r = (p ?? e).getBoundingClientRect(), w = p ? parseFloat(getComputedStyle(e).getPropertyValue("--r")) / 186.67 : 1, m = (r.left + r.right) / 2; return { l: m - (r.width / 2) * w, r: m + (r.width / 2) * w, t: r.top + (p ? r.height * 0.22 : 0), b: r.bottom }; });
        const parts = texts.flatMap((e) => [...e.querySelectorAll(".chapter > *, h1 span, .hero-words > p, .button")].map((n) => ({ from: e, shown: +getComputedStyle(n.closest(".hero-words > :not(h1)") ?? n).opacity > 0.04, name: n.textContent!, ...box(n) }))).filter((x) => x.shown);
        const hit = (x: { l: number; r: number; t: number; b: number }, y2: typeof x) => x.l < y2.r - 1 && y2.l < x.r - 1 && x.t < y2.b - 1 && y2.t < x.b - 1;
        return { full: texts.filter((e) => +getComputedStyle(e).opacity > 0.98).map((e) => e.querySelector("h1, h2")!.textContent!), clash: [...parts.flatMap((x) => parts.filter((o) => o.from !== x.from && hit(x, o)).map((o) => `${x.name} / ${o.name}`)), ...parts.filter((x) => plates.some((p) => hit(x, p))).map((x) => `${x.name} / plates`)] };
      });
      now.full.forEach((t) => seen.add(t)); now.clash.forEach((c) => clash.push(`${y.toFixed(1)}: ${c}`));
    }
    if (clash.length) bumps.push(`at ${viewport.width}: ${clash.join("; ")}`);
    for (const title of ["Weights are places.", "Every weight has a book", "Leave a letter for one person", "The rest waits in the mist"]) assert.ok(seen.has(title), `never fully shown at ${viewport.width}: ${title}`);
    assert.deepEqual(v.complaints, []); await v.context.close();
  }));  assert.deepEqual(bumps, []);

});
apart("How it works, from any page, glides to the first chapter", async () => {
  const v = await visitor(b, { viewport: { width: 1280, height: 800 } }); await v.page.goto(`${SITE}/privacy`);
  await v.page.getByRole("link", { name: "How it works" }).click(); await v.page.waitForURL(/#how$/); await v.page.waitForTimeout(2600);
  const at = await v.page.evaluate(() => [...document.querySelectorAll(".chapter")].map((e) => +getComputedStyle(e).opacity > 0.98)); assert.deepEqual(at, [true, false, false]);
  // A turn of the wheel takes over at once.
  await v.page.getByRole("link", { name: "Cairn", exact: true }).click(); await v.page.waitForTimeout(150); await v.page.mouse.wheel(0, 40); await v.page.waitForTimeout(300); const y = await v.page.evaluate(() => scrollY); await v.page.waitForTimeout(500);
  assert.ok(y > 100 && Math.abs(await v.page.evaluate(() => scrollY) - y) < 60, "kept gliding against the reader"); assert.deepEqual(v.complaints, []); await v.context.close();
});
apart("the middle of every plate button opens that plate, so touch readers land right", async () => {
  const v = await visitor(b); await signIn(v.page, "steady-kg"); await headline(v.page).filter({ hasText: "been to" }).waitFor(); await v.page.waitForTimeout(1500);
  const wrong = await v.page.evaluate(() => [...document.querySelectorAll(".plate-button")].filter((x) => { x.scrollIntoView({ block: "center", behavior: "instant" }); const r = x.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("button") !== x; }).map((x) => x.id));
  assert.deepEqual(wrong, []); await v.context.close();
});
apart("an open plate is never hidden behind its own book, even the lowest one", async () => {
  await Promise.all([{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1440, height: 900 }].map(async (viewport) => {
    const v = await visitor(b, { viewport }); await signIn(v.page, "beginner");
    for (const kg of [20, 60]) {
      await v.page.goto(`${SITE}/at/bench/${kg}`); await v.page.locator(".sheet").waitFor(); await v.page.waitForTimeout(1800);
      const r = await v.page.evaluate(() => { const p = document.querySelector("li[data-open] .plate-button")!.getBoundingClientRect(), s = document.querySelector(".sheet")!.getBoundingClientRect(); return { top: p.top, bottom: p.bottom, right: p.right, sheetTop: s.top, sheetLeft: s.left, height: innerHeight }; });
      assert.ok(r.top >= 0 && (viewport.width >= 960 ? r.right <= r.sheetLeft && r.bottom <= r.height - 80 : r.bottom <= r.sheetTop), `${kg} kg at ${viewport.width}: ${JSON.stringify(r)}`);
    }
    await v.context.close();
  }));
});
apart("a book closes by its button, by dragging it down, and by switching plates", async () => {
  const v = await visitor(b); await signIn(v.page, "steady-kg"); await headline(v.page).filter({ hasText: "been to" }).waitFor();
  await v.page.getByRole("button", { name: /^180 kg/ }).click(); await v.page.getByRole("heading", { name: "Deadlift, 180 kg" }).waitFor(); await v.page.waitForTimeout(900);
  await v.page.getByRole("button", { name: /^190 kg/ }).click(); await v.page.getByRole("heading", { name: "Deadlift, 190 kg" }).waitFor(); await say(v.page, "this book is closed");
  await v.page.getByRole("button", { name: "Close the book" }).click(); await v.page.locator(".sheet").waitFor({ state: "detached" });
  await v.page.getByRole("button", { name: /^180 kg/ }).click(); await v.page.waitForTimeout(900);
  const g = (await v.page.locator(".grab").boundingBox())!; await v.page.mouse.move(g.x + 100, g.y + 20); await v.page.mouse.down(); await v.page.mouse.move(g.x + 100, g.y + 120, { steps: 4 }); await v.page.mouse.move(g.x + 100, g.y + 260, { steps: 4 }); await v.page.mouse.up();
  await v.page.locator(".sheet").waitFor({ state: "detached" }); assert.equal(new URL(v.page.url()).pathname, "/"); await v.context.close();
});

await step("saying no in Hevy comes back kindly", async () => {
  await dad.page.goto(SITE); await dad.page.getByRole("link", { name: "Connect Hevy" }).first().click(); await dad.page.getByRole("link", { name: "Decline" }).click();
  await say(dad.page, "nothing was connected");
});
await step("a returning link with a made-up state is refused", async () => {
  await dad.page.goto(`${SITE}/connect/back?code=x&state=y`); await say(dad.page, "Start it once more");
  assert.ok(!(await dad.context.cookies()).some((c) => c.name === "cairn_session" && c.value));
});
await step("first minute: connect and see the places", async () => {
  await signIn(dad.page, dadName);
  await dad.page.getByRole("heading", { name: "You have been to 22 places." }).waitFor();
  await say(dad.page, "Bench press");
});
await step("first minute: open a book, be the first, sign it", async () => {
  await dad.page.getByRole("button", { name: /^95|^90 kg/ }).click();
  await dad.page.getByRole("heading", { name: "Bench press, 90 kg" }).waitFor();
  assert.equal(new URL(dad.page.url()).pathname, "/at/bench/90");
  const empty = await dad.page.getByText("You are the first one here.").isVisible().catch(() => false);
  if (!empty) await dad.page.getByRole("button", { name: "Sign the book" }).waitFor();
  await dad.page.getByLabel(/Leave (the first|a) note/).fill(`Eleven years. ${stamp}`);
  await dad.page.getByLabel("Sign as").fill("Dad");
  await shot(dad.page, "sign");
  await dad.page.getByRole("button", { name: "Sign the book" }).click();
  await dad.page.getByRole("button", { name: "Take my note out" }).waitFor();
});
await step("the plate slides back, and the phone's back button works", async () => {
  await dad.page.goBack(); assert.equal(new URL(dad.page.url()).pathname, "/");
  await dad.page.locator(".under").waitFor({ state: "detached" });
});
await step("first minute: leave a letter and get a link", async () => {
  await dad.page.getByRole("button", { name: /^60 kg/ }).click();
  await dad.page.getByRole("link", { name: "Leave a letter here" }).click();
  await dad.page.getByLabel("To", { exact: true }).fill("Kid"); await dad.page.getByLabel("From", { exact: true }).fill("Dad");
  await dad.page.getByLabel("Your letter").fill(SECRET);
  await dad.page.getByRole("button", { name: "Seal the letter" }).click();
  await dad.page.getByRole("heading", { name: "Sealed." }).waitFor();
  link = await dad.page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("letter-links")!))[0] as string);
  assert.match(link, /^[\w-]{32}$/);
  await shot(dad.page, "sealed");
});
await step("the sender cannot read it back", async () => {
  await dad.page.goto(`${SITE}/letters`); await say(dad.page, "Waiting on the mountain");
  await dad.page.goto(`${SITE}/l/${link}`); await say(dad.page, "yours to send");
  assert.ok(!dad.got.some((t) => t.includes(SECRET)), "the text came back to the sender");
});
await step("the link greets the right person, in pounds and kilos, before any sign-in", async () => {
  await kid.page.goto(`${SITE}/l/${link}`);
  await kid.page.getByRole("heading", { name: "Kid, Dad left something for you." }).waitFor(); await say(kid.page, "60 kg (135 lb)");
  await shot(kid.page, "arrive");
});
await step("connecting from the link comes back to the letter", async () => {
  await signIn(kid.page, kidName, `/l/${link}`);
  assert.equal(new URL(kid.page.url()).pathname, `/l/${link}`);
  await kid.page.getByRole("button", { name: "This is for me" }).click();
  await kid.page.waitForURL(`${SITE}/at/bench/60`);
  await say(kid.page, "Dad left something for you here"); await say(kid.page, "log shows 135 lb");
  await shot(kid.page, "waiting");
});
await step("asking the server directly does not open it either", async () => {
  const answer = await kid.page.evaluate(async () => {
    const id = (await (await fetch("/api/do/sync", { method: "POST", headers: { "content-type": "application/json" }, body: '{"now":false}' })).json()).mountain.letters[0].id;
    return (await fetch("/api/do/open", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) })).text();
  });
  assert.equal(answer, '{"closed":true}');
});
await step("a missed attempt does not open it", async () => {
  await hevy("lift", { who: kidName, lift: "bench", kg: 61.23, reps: 0, type: "failure" }); await kid.page.waitForTimeout(3200);
  await kid.page.getByRole("button", { name: "I just lifted" }).click(); await kid.page.getByRole("button", { name: "I just lifted" }).waitFor();
  await say(kid.page, "Dad left something for you here");
});
await step("until the lift is logged, the text was never sent to the browser", async () => {
  assert.ok(kid.got.length > 5); assert.ok(!kid.got.some((t) => t.includes("carried me")), "leaked");
  assert.ok(!(await kid.page.content()).includes("carried me"));
});
await step("135 lb goes up, Hevy's webhook arrives, the letter opens", async () => {
  await hevy("lift", { who: kidName, lift: "bench", kg: 61.23, reps: 1, webhook: true }); await kid.page.waitForTimeout(1200);
  await kid.page.goto(SITE); await say(kid.page, "A letter from Dad is ready to open");
  await kid.page.getByRole("button", { name: "Go to it" }).click();
  await kid.page.getByRole("button", { name: "Open the letter from Dad" }).waitFor(); await shot(kid.page, "ready");
  assert.ok(!kid.got.some((t) => t.includes("carried me")), "sent before it was opened");
  await kid.page.getByRole("button", { name: "Open the letter from Dad" }).click();
  await say(kid.page, SECRET); await shot(kid.page, "opened");
});
await step("Dad learns of it only when the reader says so", async () => {
  await dad.page.goto(`${SITE}/letters`); await say(dad.page, "telling you is up to them");
  await kid.page.getByRole("button", { name: "Tell Dad I opened it" }).click(); await say(kid.page, "Dad knows you opened it");
  await dad.page.reload(); await say(dad.page, "wanted you to know");
});
apart("someone else following the link gets nothing", async () => {
  const other = await visitor(b); await signIn(other.page, await person("other", "kg", [{ weeksAgo: 1, lifts: { bench: [{ weight_kg: 100, reps: 1 }] } }]));
  await other.page.goto(`${SITE}/l/${link}`); await say(other.page, "Someone has picked this up"); await other.context.close();
});
apart("a new account finds a mountain, not an empty screen", async () => {
  const v = await visitor(b); await signIn(v.page, await person("new", "kg"));
  await v.page.getByRole("heading", { name: "Your mountain starts here." }).waitFor(); await say(v.page, "leave a letter for the you who gets there");
  await shot(v.page, "new"); await v.page.getByRole("button", { name: /^20 kg, the empty bar/ }).click(); await say(v.page, "this book is closed");
  await v.page.getByRole("link", { name: "Leave a letter here" }).click(); await v.page.getByText("Me, when I get there").click();
  await v.page.getByLabel("Your letter").fill("You showed up."); await v.page.getByRole("button", { name: "Seal the letter" }).click();
  await v.page.getByRole("heading", { name: "Sealed." }).waitFor();
  assert.ok(!v.got.some((t) => t.includes("You showed up"))); assert.deepEqual(v.complaints, []); await v.context.close();
});
await step("with no signal nothing written is lost, and sending again is one letter", async () => {
  await dad.page.goto(`${SITE}/letters/new?lift=squat&at=100`);
  await dad.page.getByLabel("To", { exact: true }).fill("Sam"); await dad.page.getByLabel("From", { exact: true }).fill("Dad"); await dad.page.getByLabel("Your letter").fill("From the basement gym.");
  await dad.page.route("**/api/do/leave", async (r) => { await r.fetch(); await r.abort(); }, { times: 1 }); // arrived, but the answer got lost
  await dad.page.getByRole("button", { name: "Seal the letter" }).click(); await say(dad.page, "No signal just now");
  assert.equal(await dad.page.getByLabel("Your letter").inputValue(), "From the basement gym.");
  await dad.page.getByRole("button", { name: "Seal the letter" }).click(); await dad.page.getByRole("heading", { name: "Sealed." }).waitFor();
  await dad.page.goto(`${SITE}/letters`); assert.equal(await dad.page.getByText("For Sam").count(), 1);
});
await step("another website cannot act for you", async () => {
  const cookie = (await dad.context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  for (const origin of ["https://evil.example", "null", undefined]) {
    const r = await fetch(`${SITE}/api/do/sign-out`, { method: "POST", headers: { cookie, "content-type": "application/json", ...(origin ? { origin } : {}) }, body: "{}" });
    assert.equal(r.status, 403);
  }
  const bad = async (act: string, body: string) => (await fetch(`${SITE}/api/do/${act}`, { method: "POST", headers: { cookie, origin: SITE, "content-type": "application/json" }, body })).status;
  assert.deepEqual([await bad("nope", "{}"), await bad("constructor", "{}"), await bad("open", "[]"), await bad("open", "{"), await bad("open", '{"id":"1 or 1=1"}'), await bad("keeper-note", '{"id":"00000000-0000-4000-8000-000000000001","keep":true}')], [404, 404, 400, 400, 400, 400]);
});
apart("forged webhooks are turned away", async () => {
  const r = await fetch(`${SITE}/api/hevy`, { method: "POST", headers: { "hevy-signature": "sha256=" + "0".repeat(64) }, body: '{"userId":"x"}' }); assert.equal(r.status, 401);
  assert.equal((await fetch(`${SITE}/api/daily`)).status, 401);
});
await step("disconnecting in Hevy closes the books and says so", async () => {
  await hevy("disconnect", { who: kidName }); await kid.page.waitForTimeout(3200); await kid.page.goto(SITE);
  await kid.page.getByRole("button", { name: "I just lifted" }).click(); await say(kid.page, "Hevy says Cairn is not connected any more"); await kid.page.getByRole("link", { name: "Connect Hevy" }).waitFor();
});
await step("disconnect and delete, from the page", async () => {
  await dad.page.goto(`${SITE}/you`); await shot(dad.page, "you");
  await dad.page.getByRole("button", { name: "Disconnect and delete" }).click(); await dad.page.getByRole("button", { name: "Yes, delete my data" }).click();
  await say(dad.page, "your Hevy data is deleted here"); await dad.page.goto(`${SITE}/letters`); assert.equal(new URL(dad.page.url()).pathname, "/");
});
apart("every page fits narrow, wide and large-text screens", async () => {
  const name = await person("sizes", "lbs", [{ weeksAgo: 1, lifts: { deadlift: [{ weight_kg: 182, reps: 1 }], pullUp: [{ reps: 3 }] } }]);
  await Promise.all([{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }].map(async (viewport) => {
    const v = await visitor(b, { viewport }); await v.page.goto(SITE); await noSideways(v.page); await signIn(v.page, name); await headline(v.page).filter({ hasText: "been to" }).waitFor();
    for (const path of ["/", "/at/deadlift/180", "/at/pull-up/bodyweight", "/at/deadlift/300", "/letters", "/letters/new", "/you", "/privacy", "/terms", "/nowhere"]) {
      await v.page.goto(SITE + path); await v.page.waitForTimeout(250); await noSideways(v.page).catch((e) => { throw new Error(`${path} at ${viewport.width}: ${e.message}`); });
    }
    assert.deepEqual(v.complaints, []); await v.context.close();
  }));
});
apart("works by keyboard alone, with motion off", async () => {
  const v = await visitor(b, { reducedMotion: "reduce", isMobile: false, hasTouch: false }); await signIn(v.page, "steady-kg"); await headline(v.page).filter({ hasText: "been to" }).waitFor();
  const plate = v.page.getByRole("button", { name: /^180 kg/ }); await plate.focus(); await v.page.keyboard.press("Enter"); assert.equal(await plate.getAttribute("aria-expanded"), "true");
  await v.page.getByRole("heading", { name: "Deadlift, 180 kg" }).waitFor();
  assert.ok(await v.page.evaluate(() => document.activeElement!.classList.contains("sheet")), "focus goes to the book");
  await v.page.keyboard.press("Escape"); assert.equal(await plate.getAttribute("aria-expanded"), "false"); assert.ok(await plate.evaluate((e) => e === document.activeElement), "focus comes back to the plate"); await v.context.close();
});
apart("'You are here' can be read, for a beginner and a strong lifter, on narrow and wide screens", async () => {
  const light = (rgb: string) => { const [r, g, b] = rgb.match(/[\d.]+/g)!.map(Number); return (r! + g! + b!) / 3 > 128; };
  await Promise.all(([["beginner", 320], ["beginner", 390], ["beginner", 1440], ["steady-kg", 320], ["steady-kg", 390], ["steady-kg", 1440]] as const).map(async ([who, width]) => {
    const v = await visitor(b, { viewport: { width, height: 844 } }); await signIn(v.page, who); await headline(v.page).filter({ hasText: "been to" }).waitFor();
    const r = await v.page.evaluate(() => { const l = document.querySelector(".you-are-here")!, a = l.getBoundingClientRect(), n = l.closest("li")!, p = n.querySelector(".plate-button")!.getBoundingClientRect(), t = n.querySelector(".plate-name")!.getBoundingClientRect();
      return { on: a.left < p.right - 2, whole: a.right <= p.right + 1, screen: a.right <= innerWidth, overName: a.left < t.right, color: getComputedStyle(l).color }; });
    assert.ok(r.screen && !r.overName && (r.on ? r.whole && light(r.color) : !light(r.color)), `${who} at ${width}: ${JSON.stringify(r)}`); await v.context.close();
  }))
});
await Promise.all(alongside);
// Runs in the page from its first frame: writes down every moment a plate on the move is over words.
const WATCH = `(() => { const hits = window.__hits = new Set(); let frames = 0;
  const words = ".top a, .hero-words h1 span, .hero-words > p, .hero-words .button, .reads h2, .reads h3, .reads li > p, .statement h1, .statement p, .statement .button, .stack-head h2, .stack-head button, .pair input, .pair select, .pair label";
  const plates = ".stage .layer, .top-stones, .stack li, .kept .layer, .desk-plate .plate";
  const seen = (e) => { let o = 1; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.visibility === "hidden") return false; o *= +c.opacity; } return o > 0.03; };
  const look = () => { frames++; window.__frames = frames;
    const ps = [...document.querySelectorAll(plates)].filter(seen).map((e) => { const p = e.matches(".plate") ? e : e.querySelector(".plate"), r = (p ?? e).getBoundingClientRect(), w = p ? (parseFloat(getComputedStyle(e).getPropertyValue("--r")) || 165) / 186.67 : 1, m = (r.left + r.right) / 2; return { l: m - r.width / 2 * w, r: m + r.width / 2 * w, t: r.top + (p ? r.height * 0.24 : 0), b: r.bottom - (p ? r.height * 0.24 : 0) }; });
    for (const t of [...document.querySelectorAll(words)].filter(seen)) { const g = document.createRange(); g.selectNodeContents(t); const q = t.matches("input, select, .button") ? t.getBoundingClientRect() : g.getBoundingClientRect(); if (q.width && ps.some((p) => p.l < q.right - 1 && q.left < p.r - 1 && p.t < q.bottom - 1 && q.top < p.b - 1)) hits.add((t.textContent || t.tagName).slice(0, 40)); }
    requestAnimationFrame(look); }; requestAnimationFrame(look); })()`;
// Alone, once the rest are done: it has to see every frame.
await step("plates never pass over words while they arrive", async () => {
  const bumps: string[] = [];
  await Promise.all([{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }, { width: 1917, height: 961 }].map(async (viewport) => {
    const v = await visitor(b, { viewport, deviceScaleFactor: 1 }); await v.context.addInitScript(WATCH);
    const read = async (where: string) => { const [hits, frames] = await v.page.evaluate(() => { const w = window as unknown as { __hits: Set<string>; __frames: number }; const r = [[...w.__hits], w.__frames] as const; w.__hits.clear(); return r; }); assert.ok(frames > 25, `watched only ${frames} frames of ${where}`); if (hits.length) bumps.push(`${where} at ${viewport.width}: ${hits.join(", ")}`); };
    await v.page.goto(SITE); await v.page.waitForTimeout(3500); await read("the opening");
    for (const li of await v.page.locator(".reads li").all()) { await li.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await v.page.waitForTimeout(700); } await v.page.waitForTimeout(2600); await read("what Cairn reads");
    await signIn(v.page, "steady-kg"); await v.page.locator(".stack").waitFor(); await v.page.waitForTimeout(2600); await read("the mountain");
    await v.page.goto(`${SITE}/letters/new`); await v.page.waitForTimeout(1200); await v.page.getByLabel("Weight").selectOption({ index: 6 }); await v.page.waitForTimeout(900); await read("writing");
    await v.context.close();
  }));
  assert.deepEqual(bumps, []);
});
await step("no errors in either person's browser", async () => { assert.deepEqual([...dad.complaints, ...kid.complaints], []); });

await b.close();
console.log(`\n${passed} passed, ${broken} failed`);
process.exit(broken ? 1 : 0);
