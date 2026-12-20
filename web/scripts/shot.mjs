import { chromium } from "@playwright/test";
const [,, url, out, w, h, wait] = process.argv;
const b = await chromium.launch({ channel: "chrome", args: ["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
p.on("console", m => { if (m.type() === "error" || m.type()==="warning") logs.push(m.type()+": "+m.text().slice(0,200)); });
p.on("pageerror", e => logs.push("PAGEERROR " + e.message));
await p.goto(url);
await p.waitForTimeout(+(wait||4000));
if (process.env.ACT) { await eval(process.env.ACT); await p.waitForTimeout(+(process.env.ACTWAIT||2500)); }
await p.screenshot({ path: out });
console.log(logs.slice(0,15).join("\n"));
await b.close();
