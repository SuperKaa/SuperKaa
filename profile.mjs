// Draws the pixel-art profile and writes README.md. Run by .github/workflows/profile.yml
import fs from "node:fs";
const NAME = "SuperKaa";
const TZ = "Europe/London";

/* ---------- pixel font (5x7, one base-32 char per row) ---------- */
const F = Object.fromEntries(("A ehhvhhh|B uhhuhhu|C ehggghe|D uhhhhhu|E vgguggv|F vgguggg|G ehgnhhf|H hhhvhhh|I e44444e|J 72222ic|" +
  "K hikokih|L ggggggv|M hrllhhh|N hhpljhh|O ehhhhhe|P uhhuggg|Q ehhhlid|R uhhukih|S fgge11u|T v444444|U hhhhhhe|V hhhhha4|" +
  "W hhhllla|X hha4ahh|Y hhha444|Z v1248gv|0 ehjlphe|1 4c4444e|2 eh1248v|3 u11e11u|4 26aiv22|5 vgu11he|6 68guhhe|7 v124888|" +
  "8 ehhehhe|9 ehhf12c|. 00000cc|- 000v000|> 8421248|_ 000000v").split("|").map(s => [s[0], s.slice(2)]));
const textW = (t, s) => t.length * 6 * s - s;
function px(t, x, y, s, fill) {
  let d = "";
  [...String(t).toUpperCase()].forEach((ch, i) => [...(F[ch] || "")].forEach((row, j) => {
    const bits = parseInt(row, 32);
    for (let k = 0; k < 5; k++) if (bits & (16 >> k)) d += `M${x + (i * 6 + k) * s} ${y + j * s}h${s}v${s}h-${s}z`;
  }));
  return `<path d="${d}" fill="${fill}"/>`;
}
const R = (x, y, w, h, fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cut = (s, n) => { const a = [...String(s ?? "")]; return a.length > n ? a.slice(0, n - 1).join("") + "…" : a.join(""); };
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const rnd = (a, b) => Math.round((a + Math.random() * (b - a)) * 10) / 10;
const svg = (w, h, body, css = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">
<style>text{font-family:ui-monospace,Consolas,monospace;fill:#8b949e;font-size:9px}.b{font-family:-apple-system,Segoe UI,sans-serif;fill:#fff;font-weight:700}${css}</style>${body}</svg>`;
const card = (w, h) => R(.5, .5, w - 1, h - 1, "#151b23", 'rx="6" stroke="#232b36"');

/* ---------- data ---------- */
async function getGitHub(env) {
  const login = env.GH_USER || NAME;
  const query = `query($u:String!){user(login:$u){login bio location company avatarUrl(size:64) followers{totalCount} pullRequests{totalCount}
    repositories(first:60,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false,orderBy:{field:PUSHED_AT,direction:DESC}){totalCount nodes{
      name description url stargazerCount primaryLanguage{name color} defaultBranchRef{target{... on Commit{history(first:2){nodes{messageHeadline committedDate}}}}}}}
    contributionsCollection{totalCommitContributions contributionCalendar{totalContributions weeks{contributionDays{contributionCount}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${env.GH_TOKEN}`, "User-Agent": "pixel-profile" },
      body: JSON.stringify({ query, variables: { u: login } }),
    });
    const u = (await res.json()).data.user;
    const img = await fetch(u.avatarUrl);
    const bytes = new Uint8Array(await img.arrayBuffer());
    u.avatar = `data:${img.headers.get("content-type")};base64,` + btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
    return u;
}
const recent = u => u.repositories.nodes.filter(r => r.name.toLowerCase() !== u.login.toLowerCase()).slice(0, 4);

/* ---------- the window ---------- */
const cloud = (x, y, fill) => `<path fill="${fill}" d="M${x} ${y + 8}h8v-4h6v-4h12v4h8v4h6v6h-40z"/>`;
function sky(w) {
  const { kind, day } = w;
  const clear = kind === "clear" || kind === "partly";
  const bg = day ? (clear ? "#6db3f2" : kind === "thunder" || kind === "hail" ? "#3d4a5c" : "#7b8ea6") : (clear ? "#0d1b3d" : "#27324a");
  let s = R(24, 33, 115, 91, bg);
  if (clear && day) s += `<g class="pulse">${many(8, i => R(108, 34, 4, 6, "#ffd84d", `transform="rotate(${i * 45} 110 52)"`))}</g>` + R(103, 45, 14, 14, "#ffd84d");
  if (clear && !day) s += R(104, 44, 14, 14, "#f4f1d0") + R(110, 41, 12, 12, bg) +
    many(18, () => R(rnd(26, 136), rnd(35, 120), 2, 2, "#fff", `class="twinkle" style="animation-delay:-${rnd(0, 3)}s"`));
  const n = { clear: 0, partly: 3, fog: 2 }[kind] ?? 6;
  const speed = Math.max(12, 45 - w.wind);
  const tint = !day ? "#5a6784" : ["rain", "thunder", "hail"].includes(kind) ? "#b6c0ce" : "#fff";
  s += many(n, i => `<g class="drift" style="animation-duration:${speed + i * 3}s;animation-delay:-${rnd(0, speed)}s">${cloud(0, 36 + (i * 17) % 55, tint)}</g>`);

  const slant = Math.min(25, Math.round(w.wind * .7));
  const heavy = [65, 67, 75, 82, 86].includes(w.code);
  const fall = (count, wd, ht, fill, dur, cls = "fall") => many(count, () =>
    `<g class="${cls}" style="animation-duration:${rnd(dur * .8, dur * 1.2)}s;animation-delay:-${rnd(0, dur)}s">${R(rnd(10, 138), 24, wd, ht, fill)}</g>`);
  if (kind === "drizzle") s += fall(30, 1, 4, "#cfe6ff", 1.3);
  if (kind === "rain" || kind === "thunder") s += fall(heavy || kind === "thunder" ? 80 : 45, 2, 7, "#a9d4ff", .7);
  if (kind === "snow") s += fall(heavy ? 70 : 40, 3, 3, "#fff", 4.5, "snow");
  if (kind === "sleet") s += fall(25, 2, 6, "#a9d4ff", .8) + fall(20, 3, 3, "#fff", 2.5, "snow");
  if (kind === "hail") s += fall(40, 3, 3, "#eef6ff", .6) + fall(30, 2, 7, "#a9d4ff", .7);
  if (kind === "fog") s += many(6, i => R(-20, 40 + i * 14, 180, 8, "#dfe5ec", `opacity=".45" class="fog" style="animation-delay:-${i * 1.7}s"`));
  if (kind === "thunder" || kind === "hail") s += `<path class="bolt" fill="#ffe760" d="M70 33h12l-8 22h10l-24 38 7-28h-9z"/>` + R(24, 33, 115, 91, "#fff", 'class="flash"');
  return { s, slant };
}

/* ---------- banner ---------- */
function room(u, now) {
  const [h, m, sec] = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
    .format(now).split(":").map(Number);
  const t = (h % 12) * 3600 + m * 60 + sec;
  // every kind of weather, shuffled on each build, 10 seconds each
  const kinds = ["clear", "partly", "cloudy", "fog", "drizzle", "rain", "thunder", "snow", "hail"];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  let slant = 0;
  const weather = kinds.map((kind, i) => {
    const out = sky({ kind, code: 0, wind: 14, day: Math.random() > .35 });
    slant = out.slant;
    return `<g class="w" style="animation-delay:${i * 10}s"><g clip-path="url(#win)">${out.s}</g>${px(kind, 81 - textW(kind, 1) / 2, 139, 1, "#aab4c8")}</g>`;
  }).join("");
  const repos = u ? u.repositories.nodes : [];
  const commits = repos.flatMap(r => (r.defaultBranchRef?.target?.history.nodes || []).map(c => ({ ...c, repo: r.name })))
    .sort((a, b) => b.committedDate.localeCompare(a.committedDate)).slice(0, 8);
  const lines = commits.length ? commits.map(c => cut(`${c.repo}: ${c.messageHeadline}`, 33)) : ["$ git commit -m 'hello world'", "$ git push"];
  const code = [...lines, ...lines, ...lines].map((l, i) => `<text x="204" y="${82 + i * 10}" style="fill:#5ee38a;font-size:6.5px">${esc(l)}</text>`).join("");
  const langs = [...new Map(repos.filter(r => r.primaryLanguage).map(r => [r.primaryLanguage.name, r.primaryLanguage.color])).values()].slice(0, 9);
  const books = (langs.length ? langs : ["#3178c6", "#f1e05a", "#41b883", "#e34c26"])
    .map((c, i) => R(408 + i * 11, 79 + (i % 3) * 3, 9, 26 - (i % 3) * 3, c || "#888")).join("");

  const body = `<clipPath id="win"><rect x="24" y="33" width="115" height="91"/></clipPath><clipPath id="scr"><rect x="201" y="73" width="134" height="75"/></clipPath>
${R(0, 0, 525, 267, "#1c2130")}${many(14, i => R(i * 40, 0, 20, 210, "#1f2536"))}
${R(0, 210, 525, 57, "#3b2a22")}${R(0, 210, 525, 3, "#5a4030")}${many(3, i => R(0, 228 + i * 16, 525, 1, "#2a1d18"))}${many(12, i => R(20 + i * 47, 213 + (i % 3) * 16, 1, 15, "#2a1d18"))}
${R(19, 29, 125, 100, "#10131c")}${weather}${R(79, 33, 5, 91, "#10131c")}${R(24, 76, 115, 5, "#10131c")}${R(14, 129, 135, 7, "#6b4a34")}
${R(178, 24, 157, 29, "#10131c")}${R(180, 26, 153, 25, "#f3e6c8")}${px(NAME, 256 - textW(NAME, 3) / 2, 28, 3, "#2a1d18")}
<circle cx="458" cy="38" r="17" fill="#f6f2e6" stroke="#10131c" stroke-width="3" shape-rendering="auto"/>${many(12, i => R(457.5, 23, 1, 3, "#555", `transform="rotate(${i * 30} 458 38)"`))}
<g transform="translate(458 38)" shape-rendering="auto"><rect class="hh" x="-1.5" y="-8" width="3" height="9" fill="#222"/><rect class="mm" x="-1" y="-13" width="2" height="14" fill="#222"/><rect class="ss" x="-.5" y="-14" width="1" height="17" fill="#d33"/></g>
<path d="M175 93h14l12 72h-42z" fill="#ffd966" opacity=".12"/>${R(181, 93, 3, 62, "#555f70")}${R(174, 155, 17, 3, "#555f70")}${R(167, 81, 30, 12, "#f2c94c")}
${R(196, 68, 143, 85, "#3a4152")}${R(200, 72, 135, 77, "#0d1a14")}<g clip-path="url(#scr)"><g class="scroll">${code}</g></g>${R(260, 153, 16, 5, "#3a4152")}
${R(158, 157, 219, 8, "#6b4a34")}${R(167, 165, 7, 45, "#4d3426")}${R(360, 165, 7, 45, "#4d3426")}
${R(283, 160, 7, 57, "#343b4a")}${R(263, 176, 42, 7, "#343b4a")}${R(330, 142, 12, 15, "#eee")}${R(342, 145, 4, 7, "#eee")}
<g class="steam">${R(333, 133, 2, 6, "#fff")}${R(338, 130, 2, 6, "#fff")}</g>
${R(100, 150, 5, 40, "#2f9e58")}${R(89, 158, 16, 5, "#2f9e58")}${R(89, 148, 5, 12, "#2f9e58")}${R(105, 170, 14, 5, "#2f9e58")}${R(114, 160, 5, 12, "#2f9e58")}${R(87, 186, 31, 7, "#b8734a")}${R(90, 193, 25, 22, "#9c5b3b")}
${books}${R(406, 105, 105, 6, "#6b4a34")}${R(406, 148, 105, 6, "#6b4a34")}${many(3, i => R(477 + i * 11, 134, 8, 7, "#e8b33c") + R(480 + i * 11, 141, 2, 4, "#e8b33c") + R(478 + i * 11, 145, 6, 3, "#e8b33c"))}
<g class="breathe">${R(418, 200, 40, 15, "#e8974a")}${R(447, 193, 20, 18, "#f0a457")}${R(447, 188, 5, 6, "#f0a457")}${R(462, 188, 5, 6, "#f0a457")}${R(451, 201, 4, 1, "#3b2a22")}${R(460, 201, 4, 1, "#3b2a22")}${R(456, 205, 3, 2, "#c4605a")}</g>${R(404, 211, 22, 5, "#c97b35")}${many(3, i => R(424 + i * 8, 200, 3, 6, "#c97b35"))}
${many(3, i => `<g class="z" style="animation-delay:-${i * 1.3}s">${px("Z", 466, 176, 2, "#dbe7ff")}</g>`)}`;

  const css = `.w{opacity:0;animation:w ${kinds.length * 10}s steps(1) infinite}@keyframes w{0%{opacity:1}${(100 / kinds.length).toFixed(3)}%,100%{opacity:0}}
.hh{animation:spin 43200s linear -${t}s infinite}.mm{animation:spin 3600s linear -${m * 60 + sec}s infinite}.ss{animation:spin 60s steps(60) -${sec}s infinite}@keyframes spin{to{transform:rotate(360deg)}}
.z{opacity:0;animation:z 3.9s linear infinite}@keyframes z{0%{opacity:0;transform:translate(0,4px)}15%{opacity:1}100%{opacity:0;transform:translate(24px,-44px)}}
.fall{animation:fall 1s linear infinite}@keyframes fall{to{transform:translate(${slant}px,110px)}}
.snow{animation:snow 4s linear infinite}@keyframes snow{33%{transform:translate(7px,36px)}66%{transform:translate(-4px,73px)}to{transform:translate(${slant / 2}px,110px)}}
.drift{animation:drift 30s linear infinite}@keyframes drift{from{transform:translateX(-20px)}to{transform:translateX(150px)}}
.fog{animation:fog 9s ease-in-out infinite alternate}@keyframes fog{to{transform:translateX(18px)}}
.twinkle{animation:blink 3s infinite}.pulse{animation:blink 4s infinite}@keyframes blink{50%{opacity:.35}}
.bolt,.flash{opacity:0;animation:flash 6s infinite}@keyframes flash{0%,40%,44%,48%,100%{opacity:0}42%,46%{opacity:.85}}
.scroll{animation:scroll ${lines.length * 2}s linear infinite}@keyframes scroll{to{transform:translateY(-${lines.length * 10}px)}}
.steam{animation:steam 2.5s ease-out infinite}@keyframes steam{from{opacity:.7}to{opacity:0;transform:translateY(-9px)}}
.breathe{animation:breathe 3.9s ease-in-out infinite}@keyframes breathe{50%{transform:translateY(1.5px)}}`;
  return svg(525, 267, body, css);
}

/* ---------- cards ---------- */
function about(u) {
  const meta = [u.location, u.company, `${u.followers.totalCount} followers`, `${u.repositories.totalCount} repositories`].filter(Boolean).join(" · ");
  const words = (u.bio || "Building things, one commit at a time.").split(/\s+/);
  const bio = words.reduce((a, w) => { (a.at(-1) + " " + w).length > 55 ? a.push(w) : a[a.length - 1] += " " + w; return a; }, [""]).slice(0, 2);
  return svg(525, 137, card(525, 137) + px("> ABOUT", 21, 21, 1.5, "#3fb950") + `<text class="b" x="21" y="56" style="font-size:18px">${esc(NAME)}</text>` +
    bio.map((l, i) => `<text x="21" y="${76 + i * 14}" style="fill:#d0d7de;font-size:10px">${esc(cut(l.trim(), 60))}</text>`).join("") +
    `<text x="21" y="113" style="font-size:7.5px">${esc(cut(`@${u.login} · ${meta}`, 85))}</text>` +
    R(431, 33, 76, 76, "#e6edf3") + `<image x="433" y="35" width="72" height="72" href="${u.avatar}" style="image-rendering:pixelated"/>`);
}
function streaks(u) {
  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays.map(d => d.contributionCount));
  let best = 0, run = 0;
  for (const n of days) { run = n ? run + 1 : 0; best = Math.max(best, run); }
  let i = days.length - 1, current = 0;
  if (!days[i]) i--; // today isn't over yet
  while (i >= 0 && days[i--]) current++;
  return { best, current };
}
const short = n => n >= 1000 ? (n / 1000).toFixed(1) + "K" : String(n);
function stats(u) {
  const items = [[short(u.contributionsCollection.totalCommitContributions), "COMMITS 1Y"], [short(u.pullRequests.totalCount), "PULL REQS"],
    [short(u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0)), "STARS"], [streaks(u).best + "D", "BEST STREAK"]];
  return svg(525, 50, card(525, 50) + items.map(([v, l], i) => px(v, 17 + i * 128, 9, 2.5, "#fff") + px(l, 17 + i * 128, 33, 1.3, "#8b949e")).join(""));
}
function project(r) {
  if (!r) return svg(258, 101, card(258, 101) + px("COMING SOON", 63, 46, 2, "#8b949e"));
  let seed = [...r.name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  let icon = R(8, 20, 60, 60, "#17365c", 'rx="4"');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    if (seed & 65536) icon += R(14 + x * 6, 26 + y * 6, 6, 6, "#388bfd") + R(56 - x * 6, 26 + y * 6, 6, 6, "#388bfd");
  }
  const d = r.description || "No description yet.";
  const lang = r.primaryLanguage;
  return svg(258, 101, card(258, 101) + icon + `<text class="b" x="78" y="24" style="font-size:10px">${esc(cut(r.name, 30))}</text>` +
    `<text x="78" y="40" style="font-size:8px">${esc(cut(d, 35))}</text><text x="78" y="51" style="font-size:8px">${esc(cut([...d].slice(34).join("").trim(), 35))}</text>` +
    px(short(r.stargazerCount) + " STARS", 78, 80, 1.2, "#3fb950") +
    (lang ? R(178, 80, 8, 8, lang.color || "#888") + `<text x="190" y="87" style="font-size:8px">${esc(cut(lang.name, 13))}</text>` : ""));
}
function activity(u) {
  const cal = u.contributionsCollection.contributionCalendar;
  const { best, current } = streaks(u);
  const grid = cal.weeks.slice(-27).map((w, x) => w.contributionDays.map((d, y) => {
    const n = d.contributionCount;
    return R(21 + x * 9.5, 50 + y * 9.5, 8, 8, ["#12261e", "#0e4429", "#006d32", "#26a641", "#39d353"][n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4]);
  }).join("")).join("");
  return svg(525, 135, card(525, 135) + px("> ACTIVITY", 21, 22, 1.5, "#3fb950") + grid +
    [["CURRENT STREAK", current + " days"], ["BEST STREAK", best + " days"], ["THIS YEAR", cal.totalContributions]]
      .map(([l, v], i) => px(l, 310, 46 + i * 28, 1, "#8b949e") + `<text class="b" x="310" y="${66 + i * 28}" style="font-size:13px">${v}</text>`).join(""));
}

/* ---------- build ---------- */
const u = await getGitHub(process.env);
fs.mkdirSync("assets", { recursive: true });
const save = (name, content) => fs.writeFileSync(`assets/${name}.svg`, content);
save("room", room(u, new Date()));
save("about", about(u));
save("stats", stats(u));
save("activity", activity(u));
const cards = [0, 1, 2, 3].map(i => {
  const r = recent(u)[i];
  save(`project${i + 1}`, project(r));
  return `<a href="${r ? r.url : `https://github.com/${u.login}`}"><img src="assets/project${i + 1}.svg" width="49%" alt="${esc(r ? r.name : "Coming soon")}"></a>`;
});
const img = (name, alt) => `<img src="assets/${name}.svg" width="100%" alt="${alt}">`;
fs.writeFileSync("README.md", `<div align="center">

${img("room", "Pixel room with changing weather and a sleeping cat")}

${img("about", "About " + NAME)}

${img("stats", "GitHub stats")}

### Recent projects

${cards.join("\n")}

${img("activity", "Contribution activity")}

</div>
`);
