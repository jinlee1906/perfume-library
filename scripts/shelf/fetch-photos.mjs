// Finds an openly licensed photo on Wikimedia Commons for each ingredient, going by what its odor
// family looks like (scripts/shelf/subjects.json), the way Fraterworks pictures its materials.
// Writes public/shelf/<id>.jpg and src/data/shelf-photos.json (who took each one, and its licence).
//   node scripts/shelf/fetch-photos.mjs            fetch photos for rows that don't have one
//   node scripts/shelf/fetch-photos.mjs --redo ID,ID  pick again for these ingredients

import fs from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
const subjects = JSON.parse(fs.readFileSync(`${root}scripts/shelf/subjects.json`, "utf8"));
const ingredients = JSON.parse(fs.readFileSync(`${root}src/data/ingredients.json`, "utf8")).ingredients;
const creditsFile = `${root}src/data/shelf-photos.json`;
const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, "utf8")) : {};
fs.mkdirSync(`${root}public/shelf`, { recursive: true });

const API = "https://commons.wikimedia.org/w/api.php";
const HEADERS = { "User-Agent": "JinsPerfumeryLibrary/1.0 (https://jinlee1906.github.io/perfume-library/)" };
const FREE = /^(cc0|public domain|pd|cc by(-sa)? \d)/i;
const strip = (html) => (html ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cache = new Map();
async function candidates(query) {
  if (cache.has(query)) return cache.get(query);
  const found = [];
  // "File:..." picks one particular photo.
  if (query.startsWith("File:")) {
    const params = new URLSearchParams({ action: "query", format: "json", titles: query, prop: "imageinfo", iiprop: "url|extmetadata|size|mime", iiurlwidth: "520" });
    const page = Object.values((await (await fetch(`${API}?${params}`, { headers: HEADERS })).json()).query.pages)[0];
    const ii = page.imageinfo?.[0];
    const m = ii?.extmetadata ?? {};
    const license = strip(m.LicenseShortName?.value);
    if (ii && FREE.test(license)) {
      found.push({ title: query.slice(5), thumb: ii.thumburl, page: ii.descriptionurl, author: strip(m.Artist?.value).slice(0, 120) || "Unknown", license, licenseUrl: m.LicenseUrl?.value ?? null });
    } else console.log(`not usable: ${query} (${license || "missing"})`);
    cache.set(query, found);
    return found;
  }
  // Commons' own "quality images" first, then anything.
  // The subject in the file's own title first, Commons' "quality images" before the rest.
  const words = query.split(" ").map((w) => `intitle:${w}`).join(" ");
  for (const search of [`${words} incategory:"Quality_images"`, words, `${query} incategory:"Quality_images"`]) {
    const params = new URLSearchParams({
      action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrlimit: "20",
      gsrsearch: `${search} filetype:bitmap`, prop: "imageinfo", iiprop: "url|extmetadata|size|mime", iiurlwidth: "520",
    });
    const res = await fetch(`${API}?${params}`, { headers: HEADERS });
    const pages = Object.values((await res.json()).query?.pages ?? {}).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      const ii = p.imageinfo?.[0];
      const m = ii?.extmetadata ?? {};
      const license = strip(m.LicenseShortName?.value);
      if (!ii || !/jpeg|png/.test(ii.mime) || ii.width < 700 || ii.height < 500 || !FREE.test(license)) continue;
      if (found.some((f) => f.title === p.title)) continue;
      found.push({
        title: p.title.replace(/^File:/, ""),
        thumb: ii.thumburl,
        page: ii.descriptionurl,
        author: strip(m.Artist?.value).slice(0, 120) || "Unknown",
        license,
        licenseUrl: m.LicenseUrl?.value ?? null,
      });
    }
    await sleep(400);
  }
  cache.set(query, found);
  return found;
}

// --redo a,b,c: pick again for these ingredients, skipping the photos they had.
const redo = new Set(process.argv[2] === "--redo" ? process.argv[3].split(",") : []);
const used = new Set(Object.values(credits).map((c) => c.title));
const seen = new Map();
for (const i of ingredients) {
  if (credits[i.id] && !redo.has(i.id)) {
    if (Array.isArray(subjects.byFamily[i.odorFamily ?? ""])) seen.set(i.odorFamily, (seen.get(i.odorFamily) ?? 0) + 1);
    continue;
  }
  // A family can list several subjects, so its ingredients don't all show the same thing.
  let query = subjects.byIngredient[i.name.trim()] ?? subjects.byFamily[i.odorFamily ?? ""];
  if (Array.isArray(query)) {
    const n = (seen.get(i.odorFamily) ?? 0) + 1;
    seen.set(i.odorFamily, n);
    query = query[(n - 1) % query.length];
  }
  if (!query) continue;
  const pick = (await candidates(query)).find((c) => !used.has(c.title));
  if (!pick) {
    console.log(`no photo: ${i.name} (${query})`);
    continue;
  }
  const img = await fetch(pick.thumb, { headers: HEADERS });
  fs.writeFileSync(`${root}public/shelf/${i.id}.jpg`, Buffer.from(await img.arrayBuffer()));
  used.add(pick.title);
  credits[i.id] = { query, title: pick.title, page: pick.page, author: pick.author, license: pick.license, licenseUrl: pick.licenseUrl };
  console.log(`${i.name} ← ${pick.title}`);
  await sleep(250);
}
fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 1) + "\n");
console.log(`${Object.keys(credits).length} photos`);
