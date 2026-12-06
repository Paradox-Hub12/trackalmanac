// Printable 2027 calendar: four PDFs in /downloads/ (with and without track maps, dark and light).
//
//   npm i --no-save playwright@1.47.2 @fontsource/big-shoulders-display @fontsource/ibm-plex-sans-condensed @fontsource/ibm-plex-mono
//   npx playwright install chromium            (once; or set CHROMIUM_PATH)
//   node scripts/calendar_pdf.mjs
//
// Re-run it whenever CAL2027 in src/data.json changes, and commit the four PDFs.
// Reads src/data.json (CAL2027), src/history.json (latest layout of each circuit) and src/circuitmaps.json
// (track outlines: F1DB circuit SVGs by Jules Roy, CC BY 4.0). The logo is taken from src/app.html.
import { chromium } from "playwright";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = f => JSON.parse(readFileSync(path.join(ROOT, f), "utf8"));
const D = rd("src/data.json"), H = rd("src/history.json"), MAPS = rd("src/circuitmaps.json");
const CAL = D.CAL2027;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// circuit id (src/history.json) for each 2027 venue, matched on the circuit name in CAL2027
const CID = {
  "Bahrain International Circuit": "bahrain", "Jeddah Corniche Circuit": "jeddah", "Albert Park Circuit": "melbourne",
  "Suzuka Circuit": "suzuka", "Shanghai International Circuit": "shanghai", "Miami International Autodrome": "miami",
  "Circuit Gilles Villeneuve": "montreal", "Circuit de Monaco": "monaco", "Algarve International Circuit": "portimao",
  "Silverstone Circuit": "silverstone", "Red Bull Ring": "spielberg", "Circuit de Spa-Francorchamps": "spa-francorchamps",
  "Hungaroring": "hungaroring", "Monza Circuit": "monza", "Madring": "madring", "Baku City Circuit": "baku",
  "Istanbul Park": "istanbul", "Marina Bay Street Circuit": "marina-bay", "Circuit of the Americas": "austin",
  "Autódromo Hermanos Rodríguez": "mexico-city", "Interlagos Circuit": "interlagos", "Las Vegas Strip Circuit": "las-vegas",
  "Lusail International Circuit": "lusail", "Yas Marina Circuit": "yas-marina",
};
const cidx = Object.fromEntries(H.circuits.map((c, i) => [c.id, i]));
function layoutOf(name) {
  const id = CID[name];
  if (!id) throw new Error("No circuit id for " + name + ": add it to CID in scripts/calendar_pdf.mjs");
  const i = cidx[id];
  const last = H.races.filter(r => r.c === i && r.lay).sort((a, b) => (a.d < b.d ? 1 : -1))[0];
  const lay = last ? last.lay : id + "-1";
  if (!MAPS[lay]) throw new Error("No track map for " + lay);
  const L = H.layouts[lay] || [];
  return { lay, d: MAPS[lay], km: L[1], turns: L[2] };
}

// race day = last day of the weekend string, e.g. "30 Apr–2 May" → Sun 2 May 2027
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function raceDay(w) {
  const last = w.split("–").pop().trim().split(" ");
  const day = +last[0], mon = last[1] || w.split(" ").pop();
  const dt = new Date(Date.UTC(2027, MON.indexOf(mon), day));
  return dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) + " " + day + " " + mon;
}

const fontDir = p => path.join(ROOT, "node_modules", "@fontsource", p, "files");
function fontFace(fam, pkg, file, w) {
  const f = path.join(fontDir(pkg), file);
  return existsSync(f) ? `@font-face{font-family:"${fam}";font-weight:${w};src:url("data:font/woff2;base64,${readFileSync(f).toString("base64")}") format("woff2")}` : "";
}
const FONTS = [
  fontFace("Big Shoulders Display", "big-shoulders-display", "big-shoulders-display-latin-800-normal.woff2", 800),
  fontFace("Big Shoulders Display", "big-shoulders-display", "big-shoulders-display-latin-900-normal.woff2", 900),
  fontFace("IBM Plex Sans Condensed", "ibm-plex-sans-condensed", "ibm-plex-sans-condensed-latin-400-normal.woff2", 400),
  fontFace("IBM Plex Sans Condensed", "ibm-plex-sans-condensed", "ibm-plex-sans-condensed-latin-600-normal.woff2", 600),
  fontFace("IBM Plex Mono", "ibm-plex-mono", "ibm-plex-mono-latin-500-normal.woff2", 500),
  fontFace("IBM Plex Mono", "ibm-plex-mono", "ibm-plex-mono-latin-ext-500-normal.woff2", 500),
].join("\n");
if (!FONTS.includes("Big Shoulders")) console.warn("Fonts not installed: falling back to system fonts (see the npm line at the top).");
const LOGO = (readFileSync(path.join(ROOT, "src", "app.html"), "utf8").match(/class="hlogo logo"[^>]*><img src="(data:image\/png;base64,[^"]+)"/) || [])[1];

const THEMES = {
  dark: { sheet: "#000000", panel: "#0b0e14", panel2: "#111620", rule: "#1e2836", rule2: "#2b3a4f", ink: "#e9eff7", ink2: "#a3b4c9", ink3: "#66798f", signal: "#ff2d2d", grid: "rgba(120,170,255,.06)", plate: "transparent" },
  light: { sheet: "#ffffff", panel: "#f6f8fb", panel2: "#eef2f6", rule: "#dbe1e9", rule2: "#bfc9d6", ink: "#0e1621", ink2: "#3d4d61", ink3: "#66768a", signal: "#e0121c", grid: "rgba(30,70,140,.05)", plate: "#0b0e14" },
};

const rows = CAL.map(c => ({ rd: c[0], gp: c[1], cc: c[2], circuit: c[3], city: c[4], wk: c[5], sprint: !!c[6], day: raceDay(c[5]), ...layoutOf(c[3]) }));
const nSprint = rows.filter(r => r.sprint).length;

function html(theme, maps) {
  const t = THEMES[theme];
  const head = (small) => `<header class="${small ? "small" : ""}">
    <div class="logo"><img src="${LOGO}" alt="Track Almanac"></div>
    <div class="ttl"><div class="kick">Formula 1 · Season 2027</div><h1>2027 Calendar</h1>
    ${small ? "" : `<div class="sub">${rows.length} Grands Prix · ${nSprint} sprint weekends · Pre-season testing: Bahrain, 24–27 Feb</div>`}</div></header>`;
  const foot = (pg, of) => `<footer><span><b>trackalmanac.com</b> · Unofficial fan site, not associated with Formula 1.</span>
    <span>Dates from the official 2027 calendar; session times are announced later.${maps ? " Track maps: F1DB (Jules Roy), CC BY 4.0." : ""}</span>${of > 1 ? `<span class="pg">${pg}/${of}</span>` : ""}</footer>`;
  const tag = r => r.sprint ? `<span class="tag">Sprint</span>` : "";
  let body;
  if (!maps) {
    body = `<section class="page">${head(false)}
      <table><thead><tr><th>Rd</th><th>Grand Prix</th><th>Circuit</th><th>Weekend</th><th>Race day</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td class="rd">${String(r.rd).padStart(2, "0")}</td><td class="gp"><b>${esc(r.gp)}</b></td>
        <td class="ci">${esc(r.circuit)}<span> · ${esc(r.city)}</span></td><td class="wk">${esc(r.wk)}</td><td class="day">${esc(r.day)}</td><td>${tag(r)}</td></tr>`).join("")}
      </tbody></table><div class="fill"></div>${foot(1, 1)}</section>`;
  } else {
    const card = r => `<div class="card"><div class="top"><span class="rd">${String(r.rd).padStart(2, "0")}</span>${tag(r)}</div>
      <svg viewBox="0 0 500 500" class="map"><path d="${r.d}"/></svg>
      <div class="gp">${esc(r.gp.replace(" Grand Prix", ""))}</div>
      <div class="wk">${esc(r.wk)} <span>· race ${esc(r.day.split(" ")[0])}</span></div>
      <div class="ci">${esc(r.circuit)}</div>
      ${r.km ? `<div class="meta">${r.km.toFixed(3)} km · ${r.turns} turns</div>` : ""}</div>`;
    const pages = [rows.slice(0, 12), rows.slice(12)];
    body = pages.map((p, i) => `<section class="page">${head(i > 0)}<div class="cards">${p.map(card).join("")}</div>${foot(i + 1, pages.length)}</section>`).join("");
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${FONTS}
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:${t.sheet};color:${t.ink};-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"IBM Plex Sans Condensed","Arial Narrow",Arial,sans-serif;font-size:10.5pt}
.page{width:210mm;height:297mm;padding:13mm 13mm 11mm;display:flex;flex-direction:column;page-break-after:always;overflow:hidden;
  background:${t.sheet} linear-gradient(${t.grid} 1px,transparent 1px) 0 0/8mm 8mm,${t.sheet} linear-gradient(90deg,${t.grid} 1px,transparent 1px) 0 0/8mm 8mm}
.page:last-child{page-break-after:auto}
header{display:flex;align-items:center;gap:7mm;padding-bottom:4mm;border-bottom:1.6mm solid ${t.signal};margin-bottom:4mm}
header .logo{background:${t.plate};padding:${theme === "light" ? "2.5mm 4mm" : "0"};line-height:0}
header .logo img{height:${theme === "light" ? "15mm" : "18mm"}}
header.small .logo img{height:11mm}
.kick{font-family:"IBM Plex Mono",monospace;font-size:8pt;letter-spacing:.18em;text-transform:uppercase;color:${t.ink3}}
h1{font-family:"Big Shoulders Display","Arial Narrow",Impact,sans-serif;font-weight:900;font-size:34pt;line-height:.95;text-transform:uppercase;letter-spacing:.01em}
header.small h1{font-size:24pt}
.sub{margin-top:1.5mm;color:${t.ink2};font-size:10pt}
table{width:100%;border-collapse:collapse}
.fill{flex:1}
th{font-family:"IBM Plex Mono",monospace;font-weight:500;font-size:7.5pt;letter-spacing:.12em;text-transform:uppercase;color:${t.ink3};text-align:left;padding:0 2mm 1.8mm;border-bottom:.4mm solid ${t.rule2}}
td{padding:1.75mm 2mm;border-bottom:.25mm solid ${t.rule};vertical-align:middle}
tr:nth-child(even) td{background:${t.panel}}
td.rd{font-family:"Big Shoulders Display","Arial Narrow",sans-serif;font-weight:900;font-size:15pt;line-height:1;color:${t.signal};width:12mm}
td.gp b{display:block;font-weight:600;font-size:10.5pt;line-height:1.15}
td.ci{color:${t.ink2};font-size:8.5pt;line-height:1.15}
td.gp,td.ci{white-space:nowrap}
td.ci span{color:${t.ink3}}
td.wk,td.day{font-family:"IBM Plex Mono",monospace;font-weight:500;font-size:9pt;white-space:nowrap}
td.day{color:${t.ink2}}
.tag{display:inline-block;font-family:"IBM Plex Mono",monospace;font-weight:500;font-size:7pt;letter-spacing:.12em;text-transform:uppercase;
  color:${t.signal};border:.35mm solid ${t.signal};padding:.6mm 1.6mm;white-space:nowrap}
.cards{flex:1 1 0;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:3.5mm}
.card{background:${t.panel};border:.3mm solid ${t.rule};border-top:.9mm solid ${t.rule2};padding:2.6mm 3mm;display:flex;flex-direction:column;min-height:0;overflow:hidden}
.card .top{display:flex;justify-content:space-between;align-items:center}
.card .rd{font-family:"Big Shoulders Display","Arial Narrow",sans-serif;font-weight:900;font-size:19pt;line-height:1;color:${t.signal}}
.card .map{flex:1 1 0;height:0;min-height:0;width:100%;margin:1mm 0 1.5mm}
.card .map path{fill:none;stroke:${t.ink};stroke-width:16;stroke-linejoin:round;stroke-linecap:round}
.card .gp{font-family:"Big Shoulders Display","Arial Narrow",sans-serif;font-weight:800;font-size:14pt;line-height:1;text-transform:uppercase}
.card .wk{font-family:"IBM Plex Mono",monospace;font-weight:500;font-size:8.5pt;margin-top:1mm}
.card .wk span{color:${t.ink3}}
.card .ci{color:${t.ink2};font-size:8.5pt;margin-top:.6mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card .meta{font-family:"IBM Plex Mono",monospace;font-size:7.5pt;color:${t.ink3};margin-top:.4mm}
footer{display:flex;gap:4mm;justify-content:space-between;align-items:flex-end;margin-top:4mm;padding-top:2.5mm;border-top:.25mm solid ${t.rule2};
  font-size:7.5pt;color:${t.ink3}}
footer b{color:${t.ink}}
footer .pg{font-family:"IBM Plex Mono",monospace;white-space:nowrap}
</style></head><body>${body}</body></html>`;
}

const out = path.join(ROOT, "downloads"); mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const page = await browser.newPage();
  for (const theme of ["dark", "light"]) for (const maps of [true, false]) {
    const name = `track-almanac-2027-calendar${maps ? "-track-maps" : ""}-${theme}.pdf`;
    await page.setContent(html(theme, maps), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: path.join(out, name), format: "A4", printBackground: true, preferCSSPageSize: true });
    console.log("wrote downloads/" + name);
  }
} finally { await browser.close(); }
