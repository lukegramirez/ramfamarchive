/* =====================================================================
   Ramirez family tapes: the living room
   Clips and people live in data.js. This file runs the TV, the VCR,
   the remote, channel mode, memories and people tags.
   ===================================================================== */
(() => {
"use strict";

/* ---------- small helpers ---------- */
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const secs = s => s ? String(s).split(":").reduce((a, n) => a * 60 + Number(n), 0) : 0;
const clock = (s, full) => {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0");
  return (h || full) ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x;
};
const span = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? h + " hr " + m + " min" : m + " min"; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

const STRIPES = ["#1fa3a0", "#d1367a", "#f07a1f", "#2f6fd6", "#f2c230", "#7a4cc2"];
const DYMO = ["#b3202a", "#1f4fa8", "#1d1d21", "#1f6b45", "#7a3fa0"];
const dymoColor = n => DYMO[[...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) % DYMO.length];
const SURF_SECONDS = 240;           // how long channel mode stays on one clip
const isXmas = c => /christmas|xmas/i.test(c.t);
const onShelf = c => !c.shelf;
const years = [...new Set(CLIPS.filter(onShelf).map(c => c.y))].sort();
const homeView = c => c.shelf === "uncut" ? { kind: "uncut" } : { kind: "year", key: c.y };
const tapeName = c => c.shelf === "uncut" ? "Unsorted" : String(c.y);

/* ---------- state ---------- */
const S = {
  view: { kind: "year", key: years[0] },
  queue: [], current: null, pending: null,
  power: true, surf: false, surfUntil: 0, surfSeek: false, recent: [],
  api: "loading", waiting: null, pstate: -1,
  t: 0, dur: 0, scrubbing: false, flashUntil: 0, liveId: null,
  marks: [], digits: "", digitTimer: null,
  seen: new Set(lsGet("ramirezSeen", []))
};
let player = null;

/* ---------- memories and tags: shared database, or this browser ---------- */
const store = {
  shared: !!(BACKEND.url && BACKEND.key),
  head() { return { apikey: BACKEND.key, Authorization: "Bearer " + BACKEND.key, "Content-Type": "application/json", Prefer: "return=representation" }; },
  async load() {
    if (!this.shared) return lsGet("ramirezMarks", []);
    const r = await fetch(BACKEND.url + "/rest/v1/marks?select=id,video_id,kind,at_seconds,body,person,author,created_at&order=created_at.asc&limit=5000", { headers: this.head() });
    if (!r.ok) throw new Error("load " + r.status);
    return r.json();
  },
  async add(rows) {
    if (!this.shared) {
      const all = lsGet("ramirezMarks", []);
      const made = rows.map((r, i) => Object.assign({ id: "local-" + Date.now() + "-" + i, created_at: new Date().toISOString() }, r));
      lsSet("ramirezMarks", all.concat(made));
      return made;
    }
    const r = await fetch(BACKEND.url + "/rest/v1/marks", { method: "POST", headers: this.head(), body: JSON.stringify(rows) });
    if (!r.ok) throw new Error("save " + r.status);
    return r.json();
  }
};
const marksFor = (c, kind) => S.marks.filter(m => m.video_id === c.id && m.kind === kind);
const peopleOf = c => [...new Set(c.who.concat(marksFor(c, "person").map(m => m.person)))];
const roster = () => [...new Set(PEOPLE.concat(...CLIPS.map(c => c.who), S.marks.filter(m => m.kind === "person").map(m => m.person)))];

/* ---------- views ---------- */
function clipsFor(v) {
  if (v.kind === "year") return CLIPS.filter(c => onShelf(c) && c.y === v.key);
  if (v.kind === "xmas") return CLIPS.filter(isXmas).sort((a, b) => a.y - b.y);
  if (v.kind === "uncut") return CLIPS.filter(c => c.shelf === "uncut");
  if (v.kind === "who") return CLIPS.filter(c => peopleOf(c).includes(v.key)).sort((a, b) => a.y - b.y);
  if (v.kind === "search") {
    const q = v.key.toLowerCase();
    return CLIPS.filter(c => (c.t + " " + c.y + " " + peopleOf(c).join(" ") + " " + marksFor(c, "memory").map(m => m.body).join(" ")).toLowerCase().includes(q)).sort((a, b) => a.y - b.y);
  }
  return [];
}
const sameView = (a, b) => a.kind === b.kind && a.key === b.key;
const tapeViews = () => years.map(y => ({ kind: "year", key: y })).concat([{ kind: "xmas" }], clipsFor({ kind: "uncut" }).length ? [{ kind: "uncut" }] : []);
const viewName = v => ({ year: String(v.key), xmas: "Every Christmas", uncut: "Unsorted", who: v.key, search: "\u201C" + v.key + "\u201D" })[v.kind];

/* ---------- shelf ---------- */
function tapeEl(v, name, count, o) {
  const b = el("button", "tape" + (o.mix ? " tape--mix" : ""));
  b.type = "button";
  b.style.setProperty("--w", (36 + Math.min(count, 14) * 3) + "px");
  b.style.setProperty("--stripe", o.stripe);
  if (o.stripe2) b.style.setProperty("--stripe2", o.stripe2);
  b.style.setProperty("--tilt", (o.tilt || 0) + "deg");
  if (o.fs) b.style.setProperty("--fs", o.fs);
  b.setAttribute("aria-pressed", sameView(v, S.view));
  b.setAttribute("aria-label", name + ", " + count + (count === 1 ? " clip" : " clips"));
  const lab = el("span", "tape-label");
  lab.append(el("span", "tape-stripe"), el("span", "tape-name", name));
  b.append(lab, el("span", "tape-count", count));
  b.onclick = () => setView(v);
  return b;
}
function drawShelf() {
  const shelf = $("shelf");
  const left = shelf.scrollLeft;
  shelf.innerHTML = "";
  years.forEach((y, i) => {
    const v = { kind: "year", key: y };
    shelf.appendChild(tapeEl(v, String(y), clipsFor(v).length, { stripe: STRIPES[i % STRIPES.length], tilt: [0, -.6, 0, .5, 0, 0, -.4][i % 7] }));
  });
  shelf.appendChild(el("span", "shelf-gap"));
  shelf.appendChild(tapeEl({ kind: "xmas" }, "Christmases", clipsFor({ kind: "xmas" }).length, { mix: true, stripe: "#c8322b", stripe2: "#1f7a46", fs: ".92rem" }));
  const un = clipsFor({ kind: "uncut" }).length;
  if (un) shelf.appendChild(tapeEl({ kind: "uncut" }, "Unsorted", un, { mix: true, stripe: "#8c8c93", tilt: 2.2, fs: ".92rem" }));
  shelf.scrollLeft = left;
  const on = shelf.querySelector('[aria-pressed="true"]');
  if (on && shelf.scrollWidth > shelf.clientWidth) shelf.scrollTo({ left: on.offsetLeft - shelf.clientWidth / 2 + on.offsetWidth / 2, behavior: still() ? "auto" : "smooth" });
}

/* ---------- people labels ---------- */
function dymo(name, count) {
  const b = el("button", "dymo", name);
  b.type = "button";
  b.style.setProperty("--dymo", dymoColor(name));
  if (count != null) { b.appendChild(el("small", "", count)); if (!count) b.classList.add("zero"); }
  return b;
}
function drawChips() {
  const box = $("chips");
  box.innerHTML = "";
  const names = roster().map(n => [n, CLIPS.filter(c => peopleOf(c).includes(n)).length]).sort((a, b) => b[1] - a[1]);
  names.forEach(([n, count]) => {
    const v = { kind: "who", key: n };
    const b = dymo(n, count);
    b.setAttribute("aria-pressed", sameView(v, S.view));
    b.onclick = () => setView(sameView(v, S.view) ? { kind: "year", key: years[0] } : v);
    box.appendChild(b);
  });
}

/* ---------- index card ---------- */
function drawCard() {
  const v = S.view, list = clipsFor(v), mixed = v.kind !== "year";
  $("cardTitle").textContent = viewName(v);
  const total = list.reduce((a, c) => a + secs(c.len), 0), unknown = list.some(c => !c.len);
  $("cardMeta").textContent = list.length ? list.length + (list.length === 1 ? " clip" : " clips") + (total ? ", " + (unknown ? "over " : "") + span(total) : "") : "";
  const note = $("cardNote");
  note.hidden = !(v.kind === "uncut" || v.kind === "xmas");
  if (v.kind === "uncut") note.textContent = "One reel that still needs splitting. It covers three events across two years.";
  if (v.kind === "xmas") note.textContent = "Every Christmas clip in order, oldest first. They play back to back.";

  const ul = $("list");
  ul.innerHTML = "";
  if (!list.length) {
    const msg = v.kind === "who"
      ? "Nobody has tagged " + v.key + " in a clip yet. Play a clip they're in, then press Who on the remote."
      : "Nothing on the tapes matches that. Try a name, a year, or a word like \u201Cbirthday\u201D.";
    ul.appendChild(el("li", "empty", msg));
    return;
  }
  list.forEach(c => {
    const b = el("button", "row" + (S.current && S.current.id === c.id ? " on" : ""));
    b.type = "button";
    const th = el("span", "thumb");
    const img = el("img"); img.loading = "lazy"; img.alt = ""; img.src = "https://i.ytimg.com/vi/" + c.id + "/mqdefault.jpg";
    th.appendChild(img);
    if (mixed) th.appendChild(el("span", "thumb-year", c.y));
    const ti = el("span", "row-title", c.t);
    const who = peopleOf(c), mem = marksFor(c, "memory").length;
    const sub = [who.join(", "), mem ? mem + (mem === 1 ? " memory" : " memories") : ""].filter(Boolean).join(" / ");
    if (sub) ti.appendChild(el("span", "row-who", sub));
    const ln = el("span", "row-len", c.len || "");
    if (S.seen.has(c.id)) ln.appendChild(el("span", "seen", "watched"));
    b.append(th, ti, ln);
    b.onclick = () => play(c, list);
    const li = el("li"); li.appendChild(b); ul.appendChild(li);
  });
}

function setView(v, keepSearch) {
  S.view = v;
  if (!keepSearch) $("search").value = "";
  drawShelf(); drawChips(); drawCard();
}

/* ---------- now-playing notepad ---------- */
function drawPad() {
  const c = S.current, pad = $("pad");
  pad.hidden = !c;
  if (!c) return;
  $("padTitle").textContent = c.t;
  $("padSub").textContent = [c.shelf === "uncut" ? "1993 to 1994" : c.y, c.len ? clock(secs(c.len)) + " long" : ""].filter(Boolean).join(", ");

  const pp = $("padPeople"); pp.innerHTML = "";
  peopleOf(c).forEach(n => { const b = dymo(n); b.title = "See every clip with " + n; b.onclick = () => setView({ kind: "who", key: n }); pp.appendChild(b); });
  if (!peopleOf(c).length) pp.appendChild(el("p", "pad-none", "Nobody is tagged yet."));
  const add = el("button", "dymo dymo--add", "+ Add someone"); add.type = "button"; add.dataset.act = "who"; pp.appendChild(add);

  const chBox = $("padChapters"); chBox.innerHTML = "";
  const ch = c.ch || [];
  if (ch.length > 1) {
    chBox.appendChild(el("h3", "pad-h", "Jump to"));
    const wrap = el("div", "chapters");
    ch.forEach(([at, label]) => {
      const b = el("button", "chapter"); b.type = "button";
      b.append(el("b", "", at), document.createTextNode(label));
      b.onclick = () => seek(secs(at));
      wrap.appendChild(b);
    });
    chBox.appendChild(wrap);
  }

  const ul = $("padMemories"); ul.innerHTML = "";
  const mems = marksFor(c, "memory").sort((a, b) => (a.at_seconds || 0) - (b.at_seconds || 0));
  if (!mems.length) ul.appendChild(el("li", "pad-none", "No memories yet. Add the first one with the yellow button under the TV."));
  mems.forEach(m => {
    const li = el("li");
    const at = el("button", "mem-at", clock(m.at_seconds || 0)); at.type = "button";
    at.setAttribute("aria-label", "Jump to " + clock(m.at_seconds || 0));
    at.onclick = () => seek(m.at_seconds || 0);
    const tx = el("span", "mem-text", m.body);
    tx.appendChild(el("small", "", "from " + (m.author || "someone")));
    li.append(at, tx); ul.appendChild(li);
  });
  $("copy").textContent = "Copy a link to this moment";
}

/* ---------- timeline markers and the live note ---------- */
function drawMarks() {
  const box = $("marks"); box.innerHTML = "";
  const c = S.current;
  if (!c || !S.dur) return;
  const put = (cls, at, title) => {
    if (at == null || at > S.dur) return;
    const b = el("button", "mark " + cls); b.type = "button";
    b.style.left = (at / S.dur * 100) + "%";
    b.title = title; b.setAttribute("aria-label", title);
    b.onclick = () => seek(at);
    box.appendChild(b);
  };
  (c.ch || []).forEach(([at, label]) => put("mark--chapter", secs(at), clock(secs(at)) + " " + label));
  marksFor(c, "person").forEach(m => put("mark--person", m.at_seconds, clock(m.at_seconds) + " " + m.person + " shows up here"));
  marksFor(c, "memory").forEach(m => put("mark--memory", m.at_seconds || 0, clock(m.at_seconds || 0) + " " + m.body.slice(0, 70)));
}
function drawLive(force) {
  const c = S.current, box = $("live");
  let active = null;
  if (c) marksFor(c, "memory").forEach(m => { const a = m.at_seconds || 0; if (S.t >= a && S.t < a + 14) active = m; });
  const id = active ? active.id : (c ? "hint-on" : "hint-off");
  if (id === S.liveId && !force) return;
  S.liveId = id;
  box.innerHTML = "";
  if (active) {
    const n = el("div", "note", active.body);
    n.appendChild(el("small", "", "from " + (active.author || "someone")));
    box.appendChild(n);
  } else {
    box.appendChild(el("p", "live-hint", c
      ? "Remember something about this moment? Add it, and it pops up right here whenever anyone watches."
      : "Pick a tape from the shelf to start watching."));
  }
}

/* ---------- screen overlays ---------- */
function osd(o) {
  const box = $("osd");
  $("osdTl").textContent = o.tl || ""; $("osdTr").textContent = o.tr || "";
  $("osdMid").textContent = o.mid || ""; $("osdBr").textContent = o.br || "";
  box.className = "osd" + (o.mode ? " " + o.mode : "");
}
const osdGone = () => $("osd").classList.add("gone");
let staticRaf = 0;
function staticBurst(ms) {
  const cv = $("static"), ctx = cv.getContext("2d");
  cv.hidden = false;
  const end = performance.now() + ms;
  const frame = () => {
    const img = ctx.createImageData(cv.width, cv.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    if (performance.now() < end) staticRaf = requestAnimationFrame(frame); else cv.hidden = true;
  };
  cancelAnimationFrame(staticRaf); frame();
}
function tvState(s) { const tv = $("tv"); tv.classList.remove("is-off", "is-idle", "is-playing"); tv.classList.add("is-" + s); }
function vfd(text, ms) {
  const v = $("vfd");
  v.classList.remove("blink");
  v.textContent = text;
  if (ms) S.flashUntil = Date.now() + ms;
}
function vfdIdle() { const v = $("vfd"); v.textContent = "12:00"; v.classList.add("blink"); }

/* ---------- YouTube player ---------- */
function mountIframe(id, start, api) {
  // YouTube refuses to play (error 153) unless the embed says which site it is on.
  const q = "autoplay=1&rel=0&playsinline=1&iv_load_policy=3&start=" + start +
    "&controls=" + (api && document.fullscreenEnabled ? 0 : 1) +
    (api ? "&enablejsapi=1" : "") + "&origin=" + encodeURIComponent(location.origin);
  $("ytHost").innerHTML = '<iframe id="yt" src="https://www.youtube.com/embed/' + id + "?" + q +
    '" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video player"></iframe>';
}
function loadVideo(id, start) {
  if (S.api === "ready") {
    if (player && player.loadVideoById) player.loadVideoById({ videoId: id, startSeconds: start });
    else if (player) S.waiting = { id, start };                 // player still starting up
    else { mountIframe(id, start, true); player = new YT.Player("yt", { events: { onStateChange: onState, onReady: onReady } }); }
  } else if (S.api === "loading") {
    S.waiting = { id, start };
    setTimeout(() => { if (S.api === "loading") { S.api = "failed"; flushWaiting(); } }, 5000);
  } else {
    mountIframe(id, start, false);                              // plain embed, YouTube's own controls
  }
}
function flushWaiting() { const w = S.waiting; S.waiting = null; if (w) loadVideo(w.id, w.start); }
function onReady() { flushWaiting(); }
function onState(e) {
  S.pstate = e.data;
  document.body.classList.toggle("playing", e.data === 1 || e.data === 3);
  if (e.data === 1 && S.surf && S.surfSeek) {                   // length was unknown: jump once we know it
    S.surfSeek = false;
    let d = 0; try { d = player.getDuration() || 0; } catch (x) {}
    if (d > 40) { const at = Math.floor(Math.random() * d * .85); S.surfUntil = Math.min(d - 2, at + SURF_SECONDS); player.seekTo(at, true); }
  }
  if (e.data === 0) {
    if (S.surf) surfNext();
    else if (!step(1, true)) {
      osd({ tl: "STOP \u25A0", mid: "END OF TAPE. PICK ANOTHER FROM THE SHELF" });
      tvState("idle"); vfd("STOP  0:00:00");
    }
  }
}
window.onYouTubeIframeAPIReady = () => { S.api = "ready"; flushWaiting(); };
(function () {
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  s.onerror = () => { S.api = "failed"; flushWaiting(); };
  document.head.appendChild(s);
})();
const live = () => !!(S.current && player && player.seekTo && player.getCurrentTime);
const now = () => { try { return live() ? player.getCurrentTime() || 0 : 0; } catch (e) { return 0; } };

/* ---------- play a clip ---------- */
function play(c, list, startAt, opt) {
  opt = opt || {};
  if (location.protocol === "file:") {
    osd({ tl: "VIDEO 1", mid: "YOUTUBE ONLY PLAYS ON THE REAL SITE. OPEN THE GITHUB PAGES LINK INSTEAD OF THIS FILE" });
    return;
  }
  if (!S.power) { S.power = true; }
  if (!opt.surf && S.surf) surfOff();
  S.current = c; S.pending = null;
  S.queue = list && list.length ? list : clipsFor(homeView(c));
  S.seen.add(c.id); lsSet("ramirezSeen", [...S.seen]);
  S.dur = secs(c.len); S.t = startAt || 0; S.liveId = null;
  const start = Math.floor(startAt || 0);

  if (opt.surf) {
    osd({ tr: "CH " + String(CLIPS.indexOf(c) + 2).padStart(2, "0"), br: String(c.y), mode: "clear" });
    if (!still()) staticBurst(550);
    setTimeout(osdGone, still() ? 0 : 1400);
  } else {
    osd({ tl: "PLAY \u25B6", br: String(c.y) });
    setTimeout(osdGone, still() ? 0 : 900);
  }
  loadVideo(c.id, start);
  tvState("playing");

  const slot = $("slotLabel");
  slot.hidden = false; slot.textContent = tapeName(c);
  slot.style.setProperty("--stripe", c.shelf ? "#8c8c93" : STRIPES[years.indexOf(c.y) % STRIPES.length]);
  slot.style.animation = "none"; void slot.offsetWidth; slot.style.animation = "";

  $("scrub").disabled = false;
  drawPad(); drawCard(); drawMarks(); drawLive(true);
  try { history.replaceState(null, "", "#v=" + c.id); } catch (e) {}
  document.title = c.t + " (" + c.y + ") | Ramirez family tapes";
  if (!opt.surf && window.innerWidth <= 900) $("tv").scrollIntoView({ block: "start" });
}

function seek(s) {
  if (live()) { player.seekTo(s, true); if (player.playVideo) player.playVideo(); S.t = s; }
  else if (S.current) play(S.current, S.queue, s);
}
function step(dir, auto) {
  if (S.surf && !auto) { surfNext(); return true; }
  if (!S.current) { const l = clipsFor(S.view); if (l[0]) play(l[0], l); return !!l[0]; }
  const i = S.queue.findIndex(c => c.id === S.current.id), n = S.queue[i + dir];
  if (n) { play(n, S.queue); return true; }
  if (!auto) vfd(dir > 0 ? "LAST CLIP" : "FIRST CLIP", 1200);
  return false;
}

/* ---------- channel mode ---------- */
function surfNext() {
  const pool = CLIPS.filter(c => !S.recent.includes(c.id));
  const c = pick(pool.length ? pool : CLIPS);
  S.recent.push(c.id); if (S.recent.length > 14) S.recent.shift();
  const d = secs(c.len);
  let start = 0;
  S.surfSeek = false; S.surfUntil = 0;
  if (d > 40) { start = Math.floor(Math.random() * d * .85); S.surfUntil = Math.min(d - 2, start + SURF_SECONDS); }
  else if (!d) S.surfSeek = true;
  S.view = homeView(c);
  $("search").value = ""; drawShelf(); drawChips();
  play(c, null, start, { surf: true });
}
function surfOn() { S.surf = true; S.recent = []; document.body.classList.add("surfing"); surfNext(); }
function surfOff() { S.surf = false; S.surfUntil = 0; S.surfSeek = false; document.body.classList.remove("surfing"); }

/* ---------- the tick: counter, scrubber, live notes ---------- */
function tick() {
  if (!S.current) return;
  if (live()) {
    let t = 0, d = 0;
    try { t = player.getCurrentTime() || 0; d = player.getDuration() || 0; } catch (e) { return; }
    if (d && Math.abs(d - S.dur) > 1) { S.dur = d; drawMarks(); }
    S.t = t;
  }
  const sc = $("scrub");
  if (!S.scrubbing) { sc.max = Math.max(1, Math.floor(S.dur)); sc.value = S.t; sc.style.setProperty("--pct", (S.dur ? S.t / S.dur * 100 : 0) + "%"); $("tNow").textContent = clock(S.t); }
  $("tEnd").textContent = S.dur ? clock(S.dur) : "";
  if (Date.now() > S.flashUntil) {
    const label = S.surf ? "CH" + String(CLIPS.indexOf(S.current) + 2).padStart(2, "0") : S.pstate === 2 ? "PAUSE" : S.pstate === 3 ? "LOAD" : "PLAY";
    vfd(label.padEnd(6, " ") + clock(S.t, true));
  }
  drawLive();
  if (S.surf && S.surfUntil && S.pstate === 1 && S.t >= S.surfUntil) surfNext();
}
setInterval(tick, 250);

/* ---------- remote actions ---------- */
const needClip = () => {
  if (S.current) return true;
  vfd("NO TAPE", 1500);
  if (S.power) osd({ tl: "VIDEO 1", mid: "PLAY A CLIP FIRST, THEN TRY THAT AGAIN" });
  return false;
};
const noApi = () => { if (live()) return false; if (S.current) vfd("USE PLAYER", 1500); return true; };

const ACT = {
  play() {
    if (!S.power) return ACT.power();
    if (!S.current) {
      if (S.pending) return play(S.pending.c, S.pending.list, S.pending.t);
      const l = clipsFor(S.view); if (l[0]) play(l[0], l);
      return;
    }
    if (noApi()) return;
    if (player.getPlayerState() === 1) player.pauseVideo(); else player.playVideo();
  },
  stop() {
    surfOff();
    if (!S.current) return;
    try { if (player && player.stopVideo) player.stopVideo(); } catch (e) {}
    S.pending = { c: S.current, list: S.queue, t: 0 };
    S.current = null; S.pstate = -1;
    document.body.classList.remove("playing");
    osd({ tl: "STOP \u25A0", mid: "PRESS PLAY TO START AGAIN, OR PICK A TAPE" });
    tvState("idle"); vfd("STOP  0:00:00");
    $("scrub").disabled = true; $("slotLabel").hidden = true;
    drawPad(); drawCard(); drawMarks(); drawLive(true);
  },
  rew() { if (!needClip() || noApi()) return; seek(Math.max(0, now() - 10)); vfd("\u25C0\u25C0 REW 10", 900); },
  ff() { if (!needClip() || noApi()) return; seek(Math.min((S.dur || 1e9) - 1, now() + 10)); vfd("FF 10 \u25B6\u25B6", 900); },
  next() { step(1); },
  prev() { step(-1); },
  "tape+"() { stepTape(1); },
  "tape-"() { stepTape(-1); },
  "vol+"() { volume(10); },
  "vol-"() { volume(-10); },
  mute() {
    if (noApi()) return;
    if (player.isMuted()) { player.unMute(); vfd("SOUND ON", 1000); } else { player.mute(); vfd("MUTE", 1000); }
  },
  speed() {
    if (!needClip() || noApi()) return;
    const rates = [1, 1.5, 2, .5], r = rates[(rates.indexOf(player.getPlaybackRate()) + 1) % rates.length];
    player.setPlaybackRate(r); vfd("SPEED " + r + "X", 1200);
  },
  power() {
    S.power = !S.power;
    if (!S.power) {
      surfOff();
      try { if (player && player.stopVideo) player.stopVideo(); } catch (e) {}
      if (S.current) S.pending = { c: S.current, list: S.queue, t: Math.floor(S.t) };
      S.current = null; S.pstate = -1;
      document.body.classList.remove("playing");
      osd({ mode: "black shut" }); tvState("off"); vfdIdle();
      $("scrub").disabled = true;
      drawPad(); drawCard(); drawMarks(); drawLive(true);
    } else {
      osd({ tl: "VIDEO 1", mid: S.pending ? "PRESS PLAY TO PICK UP WHERE YOU LEFT OFF" : "PICK A TAPE, OR PRESS CHANNEL" });
      tvState("idle");
    }
  },
  lights() { const dim = $("room").classList.toggle("dim"); vfd(dim ? "LIGHTS OFF" : "LIGHTS ON", 1200); },
  surf() { if (S.surf) { surfOff(); vfd("CHANNEL OFF", 1200); } else surfOn(); },
  random() { const c = pick(CLIPS); setView(homeView(c)); play(c, clipsFor(S.view)); },
  memo() { if (needClip()) openMemo(); },
  who() { if (needClip()) openWho(); },
  full() {
    const s = $("screen");
    if (document.fullscreenElement) document.exitFullscreen();
    else if (s.requestFullscreen) s.requestFullscreen().catch(() => vfd("NO FULLSCREEN", 1500));
    else vfd("USE PLAYER", 1500);
  },
  link() {
    if (!needClip()) return;
    const url = location.href.split("#")[0] + "#v=" + S.current.id + (S.t > 5 ? "&t=" + Math.floor(S.t) : "");
    const done = () => { $("copy").textContent = "Link copied"; vfd("LINK COPIED", 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => prompt("Copy this link", url));
    else prompt("Copy this link", url);
  }
};
function volume(d) {
  if (noApi()) return;
  const v = Math.max(0, Math.min(100, (player.isMuted() ? 0 : player.getVolume()) + d));
  player.unMute(); player.setVolume(v);
  vfd("VOL " + "\u2588".repeat(Math.round(v / 10)).padEnd(10, "\u2591"), 1100);
}
function stepTape(dir) {
  const all = tapeViews();
  let i = all.findIndex(v => sameView(v, S.view));
  i = i < 0 ? 0 : (i + dir + all.length) % all.length;
  setView(all[i]);
  vfd("TAPE " + (all[i].kind === "year" ? all[i].key : all[i].kind === "xmas" ? "XMAS" : "UNSORTED"), 1300);
}
function digit(n) {
  S.digits += n;
  clearTimeout(S.digitTimer);
  if (S.digits.length < 2) { vfd("TAPE " + S.digits + "_", 1600); S.digitTimer = setTimeout(() => { S.digits = ""; }, 1600); return; }
  const two = Number(S.digits); S.digits = "";
  const y = (two >= 50 ? 1900 : 2000) + two;
  if (years.includes(y)) { setView({ kind: "year", key: y }); vfd("TAPE " + y, 1400); }
  else vfd("NO TAPE " + y, 1600);
}
function irFlash() {
  [$("ir"), $("sensor")].forEach(e => { e.classList.add("flash"); setTimeout(() => e.classList.remove("flash"), 140); });
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-act],[data-digit]");
  if (!b) return;
  if (b.closest(".remote, .minibar")) irFlash();
  if (b.dataset.digit != null) digit(b.dataset.digit);
  else if (ACT[b.dataset.act]) ACT[b.dataset.act]();
});
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.querySelector("dialog[open]") || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const map = { " ": "play", k: "play", ArrowLeft: "rew", ArrowRight: "ff", ArrowUp: "vol+", ArrowDown: "vol-", n: "next", p: "prev", c: "surf", m: "memo", w: "who", f: "full", l: "lights", r: "random" };
  if (e.key === " " && e.target.tagName === "BUTTON") return;
  if (/^[0-9]$/.test(e.key)) { digit(e.key); irFlash(); return; }
  const a = map[e.key];
  if (a) { e.preventDefault(); ACT[a](); irFlash(); }
});

/* scrubber */
const sc = $("scrub");
sc.addEventListener("input", () => { S.scrubbing = true; sc.style.setProperty("--pct", (sc.value / sc.max * 100) + "%"); $("tNow").textContent = clock(sc.value); });
sc.addEventListener("change", () => { S.scrubbing = false; seek(Number(sc.value)); });

/* pop-up remote on narrow windows */
const remoteShow = on => { $("remote").classList.toggle("open", on); $("scrim").hidden = !on; };
$("remoteOpen").onclick = () => remoteShow(true);
$("remoteClose").onclick = () => remoteShow(false);
$("scrim").onclick = () => remoteShow(false);
document.addEventListener("keydown", e => { if (e.key === "Escape") remoteShow(false); });

/* search */
let lastView = S.view;
$("search").addEventListener("input", e => {
  const q = e.target.value.trim();
  if (q) { if (S.view.kind !== "search") lastView = S.view; setView({ kind: "search", key: q }, true); }
  else setView(lastView, true);
});

/* ---------- dialogs: add a memory, tag people ---------- */
let resumeAfter = false;
function holdPlayback() { resumeAfter = live() && player.getPlayerState() === 1; if (resumeAfter) player.pauseVideo(); }
function releasePlayback() { if (resumeAfter && live()) player.playVideo(); resumeAfter = false; }
const whereText = () => "At " + clock(S.t) + " in \u201C" + S.current.t + "\u201D (" + S.current.y + "). " +
  (store.shared ? "Everyone in the family will see it." : "For now this is saved on this device only.");
document.querySelectorAll("dialog").forEach(d => {
  d.addEventListener("close", releasePlayback);
  d.querySelector("[data-close]").onclick = () => d.close();
});
async function save(rows, errEl, btn, okText) {
  errEl.hidden = true; btn.disabled = true;
  try {
    const made = await store.add(rows);
    S.marks = S.marks.concat(made);
    drawPad(); drawCard(); drawChips(); drawMarks(); drawLive(true);
    vfd(okText, 1600);
    return true;
  } catch (e) {
    errEl.textContent = "That didn't save. Check your connection and try again.";
    errEl.hidden = false;
    return false;
  } finally { btn.disabled = false; }
}

let memoAt = 0;
function openMemo() {
  holdPlayback();
  memoAt = Math.floor(S.t);
  $("memoWhere").textContent = whereText();
  $("memoText").value = ""; $("memoName").value = lsGet("ramirezName", "");
  $("memoErr").hidden = true;
  $("memoDlg").showModal(); $("memoText").focus();
}
$("memoForm").addEventListener("submit", async e => {
  e.preventDefault();
  const body = $("memoText").value.trim(), author = $("memoName").value.trim();
  if (!body || !author) return;
  lsSet("ramirezName", author);
  const ok = await save([{ video_id: S.current.id, kind: "memory", at_seconds: memoAt, body, person: null, author }], $("memoErr"), e.submitter || $("memoForm").querySelector(".btn-main"), "MEMORY SAVED");
  if (ok) $("memoDlg").close();
});

let whoAtSec = 0;
function openWho() {
  holdPlayback();
  whoAtSec = Math.floor(S.t);
  $("whoWhere").textContent = "\u201C" + S.current.t + "\u201D (" + S.current.y + "). Tap everyone you can spot.";
  const grid = $("whoGrid"); grid.innerHTML = "";
  const have = peopleOf(S.current);
  roster().forEach(n => {
    const b = dymo(n);
    const has = have.includes(n);
    b.setAttribute("aria-pressed", has); b.disabled = has;
    b.onclick = () => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    grid.appendChild(b);
  });
  $("whoOther").value = ""; $("whoName").value = lsGet("ramirezName", "");
  $("whoAt").checked = whoAtSec > 3;
  $("whoAtLabel").textContent = "They show up right around " + clock(whoAtSec);
  $("whoErr").hidden = true;
  $("whoDlg").showModal();
}
$("whoForm").addEventListener("submit", async e => {
  e.preventDefault();
  const names = [...$("whoGrid").querySelectorAll('.dymo[aria-pressed="true"]:not(:disabled)')].map(b => b.firstChild.textContent);
  const other = $("whoOther").value.trim();
  if (other && !peopleOf(S.current).includes(other) && !names.includes(other)) names.push(other);
  const author = $("whoName").value.trim();
  const err = $("whoErr");
  if (!names.length) { err.textContent = "Tap at least one name, or type one in."; err.hidden = false; return; }
  if (!author) return;
  lsSet("ramirezName", author);
  const at = $("whoAt").checked ? whoAtSec : null;
  const rows = names.map(n => ({ video_id: S.current.id, kind: "person", at_seconds: at, body: null, person: n, author }));
  const ok = await save(rows, err, $("whoForm").querySelector(".btn-main"), "TAGS SAVED");
  if (ok) $("whoDlg").close();
});

/* ---------- your own sticker and poster images ----------
   Drop files into the stickers folder and they appear on their own:
   rams, broncos (stickers on the TV) and poster (replaces the wall poster).
   Any of .png .svg .jpg .webp works. */
function firstImage(name, done) {
  const exts = ["png", "svg", "jpg", "jpeg", "webp"];
  (function next(i) {
    if (i >= exts.length) return;
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => next(i + 1);
    img.alt = ""; img.src = "stickers/" + name + "." + exts[i];
  })(0);
}
["rams", "broncos"].forEach((n, i) => firstImage(n, img => { img.className = "sticker-img sticker-img-" + (i ? "b" : "a"); $("stickers").appendChild(img); }));
firstImage("poster", img => {
  const p = $("poster");
  [...p.children].forEach(c => { if (!c.classList.contains("tack")) c.remove(); });
  p.classList.add("poster--img"); p.appendChild(img);
});

/* ---------- start ---------- */
(function start() {
  const total = CLIPS.reduce((a, c) => a + secs(c.len), 0);
  $("topMeta").textContent = years[0] + " to " + years[years.length - 1] + ". " + CLIPS.length + " clips, more than " + Math.floor(total / 3600) + " hours of tape.";
  vfdIdle();

  const m = location.hash.match(/v=([\w-]{6,})/), tm = location.hash.match(/t=(\d+)/);
  const linked = m && CLIPS.find(c => c.id === m[1]);
  if (linked) {
    S.view = homeView(linked);
    S.pending = { c: linked, list: clipsFor(S.view), t: tm ? Number(tm[1]) : 0 };
    osd({ tl: "VIDEO 1", mid: "SOMEONE SENT YOU \u201C" + linked.t.toUpperCase() + "\u201D. PRESS PLAY", br: String(linked.y) });
  }
  setView(S.view);
  drawPad(); drawLive(true);

  store.load().then(rows => { S.marks = Array.isArray(rows) ? rows : []; drawChips(); drawCard(); drawPad(); drawMarks(); })
    .catch(() => { S.marks = []; });
})();

})();
