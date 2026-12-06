/* Kenogaea table: shared battle map, tokens, turn order and dice.
   Everything shared lives in Firebase Realtime Database under /t.
   DM link: add ?dm to the URL. Players: plain link, then pick a character. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const DM = new URLSearchParams(location.search).has("dm");
if (DM) document.body.classList.add("dm");

const conn = t => { $("conn").textContent = t; };
if (!window.FIREBASE_CONFIG) { conn("Not set up yet: config.js has no Firebase settings."); return; }

firebase.initializeApp(window.FIREBASE_CONFIG);
const db = firebase.database();
const R = db.ref("t");
const NOW = firebase.database.ServerValue.TIMESTAMP;

/* ---------- presets (first run only) ---------- */
const PRESET_MAPS = {
  drains:     { name: "Drains under the Warrens", src: "maps/drains.jpg",     cols: 24, w: 2400, h: 1200, grid: false },
  wickfield:  { name: "The Wickfield",            src: "maps/wickfield.jpg",  cols: 26, w: 2600, h: 1800, grid: false },
  oreroad:    { name: "Ore road",                 src: "maps/ore-road.jpg",   cols: 26, w: 2600, h: 1600, grid: false },
  riverdocks: { name: "Riverdocks",               src: "maps/riverdocks.jpg", cols: 24, w: 2400, h: 1800, grid: false }
};
const PRESET_TOKENS = {
  "pc-bahookie": { name: "Bahookie McGee",   kind: "pc", color: "#d9792e", hp: 12, max: 12, ac: 15, im: 2,  map: "drains", x: 2, y: 4, size: 1 },
  "pc-brandolf": { name: "Brandolf the Guy", kind: "pc", color: "#9460ce", hp: 6,  max: 6,  ac: 14, im: 1,  map: "drains", x: 1, y: 5, size: 1 },
  "pc-meep":     { name: "Meep",             kind: "pc", color: "#40a5a0", hp: 7,  max: 7,  ac: 9,  im: -1, map: "drains", x: 2, y: 6, size: 1 },
  "pc-adam":     { name: "Adam",             kind: "pc", color: "#b52336", hp: 13, max: 13, ac: 18, im: 2,  map: "offstage", x: 0, y: 0, size: 1 },
  "rats-1": { name: "Swarm of Rats 1", kind: "npc", img: "tokens/rats-1.png", hp: 14, max: 14, ac: 10, im: 0, map: "drains", x: 10, y: 3, size: 1, hidden: true },
  "rats-2": { name: "Swarm of Rats 2", kind: "npc", img: "tokens/rats-2.png", hp: 14, max: 14, ac: 10, im: 0, map: "drains", x: 13, y: 8, size: 1, hidden: true },
  "rats-3": { name: "Swarm of Rats 3", kind: "npc", img: "tokens/rats-3.png", hp: 14, max: 14, ac: 10, im: 0, map: "drains", x: 12, y: 1, size: 1, hidden: true }
};
const TOKEN_FILES = ["rats-1","rats-2","rats-3","risen-1","risen-2","risen-3","risen-4","risen-5","risen-6","wolf-1","wolf-2","wolf-3",
  "smuggler-1","smuggler-2","smuggler-3","dockhand-1","dockhand-2","orrin-vell","grey-hood-1","grey-hood-2"];

/* ---------- state ---------- */
let maps = {}, active = null, tokens = {}, turn = {}, curtain = false, mapImgs = {};
let meId = localStorage.getItem("kt_me") || null;
let sel = null, dragging = null;
const view = { s: 0.5, tx: 0, ty: 0 };
let fitted = null;

/* ---------- helpers ---------- */
const g = () => { const m = maps[active]; return m ? m.w / m.cols : 100; };
const visible = t => t && (DM || !t.hidden);
const canMove = (id, t) => DM || (t && t.kind === "pc" && id === meId);
const canEdit = canMove;
const initials = n => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
const status = t => !t.max ? "" : t.hp <= 0 ? "Down" : t.hp <= t.max / 2 ? "Bloodied" : "Healthy";
const hpText = t => (DM || t.kind === "pc") ? `${t.hp}/${t.max}` : status(t);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function rnd(n) { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] % n) + 1; }

/* ---------- dice ---------- */
function roll(exprRaw) {
  let expr = String(exprRaw).toLowerCase().trim();
  let mode = /\b(adv|advantage)\b/.test(expr) ? "adv" : /\b(dis|disadvantage)\b/.test(expr) ? "dis" : null;
  expr = expr.replace(/\b(adv|advantage|dis|disadvantage)\b/g, "").replace(/\s+/g, "");
  if (!expr) expr = "1d20";
  const parts = expr.match(/[+-]?[^+-]+/g);
  if (!parts) throw new Error("Can't read that roll");
  let total = 0, detail = [], nat = null, dice20 = 0, usedMode = false;
  for (const p of parts) {
    const sign = p[0] === "-" ? -1 : 1;
    const body = p.replace(/^[+-]/, "");
    let m = body.match(/^(\d*)d(\d+)$/);
    if (m) {
      const n = Math.min(+(m[1] || 1), 100), sides = +m[2];
      if (!sides || sides > 1000) throw new Error("Odd dice");
      if (sides === 20 && n === 1 && mode && !usedMode) {
        const a = rnd(20), b = rnd(20), k = mode === "adv" ? Math.max(a, b) : Math.min(a, b);
        usedMode = true; dice20++; nat = k;
        total += sign * k; detail.push(`${sign < 0 ? "−" : ""}d20(${a}, ${b} → ${k})`);
      } else {
        const rs = Array.from({ length: n }, () => rnd(sides));
        if (sides === 20) { dice20 += n; if (n === 1) nat = rs[0]; }
        total += sign * rs.reduce((x, y) => x + y, 0);
        detail.push(`${sign < 0 ? "−" : ""}${n}d${sides}(${rs.join(", ")})`);
      }
    } else if (/^\d+$/.test(body)) { total += sign * +body; detail.push(`${sign < 0 ? "−" : "+"}${body}`); }
    else throw new Error("Can't read “" + body + "”");
  }
  if (dice20 !== 1) nat = null;
  return { total, detail: detail.join(" ").replace(/^\+/, ""), nat: nat === 20 || nat === 1 ? nat : null, mode };
}
function myName() { return DM ? "DM" : (tokens[meId] && tokens[meId].name) || "Someone"; }
function postRoll(expr, label) {
  let r; try { r = roll(expr); } catch (e) { flashExpr(e.message); return null; }
  const sec = DM && $("secret").checked;
  R.child("rolls").push({ who: myName(), expr: (label ? label + ": " : "") + expr, detail: r.detail, total: r.total, nat: r.nat, sec, t: NOW });
  return r;
}
function flashExpr(msg) { const i = $("rollexpr"); i.value = ""; i.placeholder = msg; setTimeout(() => i.placeholder = "1d20+5, 2d6+3, 1d20+4 adv", 2500); }
document.querySelectorAll("[data-roll]").forEach(b => b.addEventListener("click", () => postRoll(b.dataset.roll)));
$("rollform").addEventListener("submit", e => { e.preventDefault(); const v = $("rollexpr").value.trim(); if (v && postRoll(v)) $("rollexpr").value = ""; });

function addLog(key, r) {
  if (r.sec && !DM) return;
  const li = el("li", (r.nat === 20 ? "n20" : r.nat === 1 ? "n1" : "") + (r.sec ? " sec" : ""));
  li.id = "r-" + key;
  const top = el("div"); top.append(el("b", null, String(r.total)), document.createTextNode("  " + (r.who || "") + (r.sec ? " (secret)" : "")));
  li.append(top, el("div", "d", `${r.expr} · ${r.detail}`));
  $("log").prepend(li);
}

/* ---------- map view ---------- */
const stage = $("stage"), world = $("world");
function applyView() { world.style.transform = `translate(${view.tx}px,${view.ty}px) scale(${view.s})`; world.style.setProperty("--inv", 1 / view.s); }
function fit() {
  const m = maps[active]; if (!m) return;
  const W = stage.clientWidth, H = stage.clientHeight;
  view.s = Math.min(W / m.w, H / m.h) * 0.98;
  view.tx = (W - m.w * view.s) / 2; view.ty = (H - m.h * view.s) / 2; applyView();
}
function zoomAt(f, cx, cy) {
  const ns = Math.min(4, Math.max(0.08, view.s * f));
  view.tx = cx - (cx - view.tx) * ns / view.s; view.ty = cy - (cy - view.ty) * ns / view.s; view.s = ns; applyView();
}
function toWorld(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left - view.tx) / view.s, y: (e.clientY - r.top - view.ty) / view.s }; }
stage.addEventListener("wheel", e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
$("zin").onclick = () => zoomAt(1.25, stage.clientWidth / 2, stage.clientHeight / 2);
$("zout").onclick = () => zoomAt(1 / 1.25, stage.clientWidth / 2, stage.clientHeight / 2);
$("zfit").onclick = fit;
window.addEventListener("resize", () => { if (fitted === active) fit(); });

let pan = null;
stage.addEventListener("pointerdown", e => {
  if (e.target.closest(".tok") || e.target.closest(".zoom")) return;
  pan = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
  stage.setPointerCapture(e.pointerId); stage.classList.add("panning");
});
stage.addEventListener("pointermove", e => {
  if (!pan) return;
  if (Math.abs(e.clientX - pan.x) + Math.abs(e.clientY - pan.y) > 4) pan.moved = true;
  view.tx = pan.tx + e.clientX - pan.x; view.ty = pan.ty + e.clientY - pan.y; applyView();
});
stage.addEventListener("pointerup", e => {
  if (!pan) return; const moved = pan.moved; pan = null; stage.classList.remove("panning");
  if (!moved && !e.target.closest(".tok")) { sel = null; renderSel(); renderTokens(); }
});
stage.addEventListener("dblclick", e => {
  if (e.target.closest(".tok")) return;
  const p = toWorld(e); R.child("ping").set({ x: p.x, y: p.y, map: active, who: myName(), t: NOW });
});

function showPing(p) {
  if (!p || p.map !== active || Date.now() - (p.t || 0) > 5000) return;
  const d = el("div", "ping"); d.style.left = p.x + "px"; d.style.top = p.y + "px";
  $("pings").append(d); setTimeout(() => d.remove(), 1700);
}

function applyMap() {
  const m = maps[active];
  $("mapname").textContent = m ? m.name : "No map";
  if (DM) $("mapsel").value = active || "";
  if (!m) { $("mapimg").removeAttribute("src"); return; }
  const img = $("mapimg");
  img.width = m.w; img.height = m.h; world.style.width = m.w + "px"; world.style.height = m.h + "px";
  if (m.src === "db") {
    if (mapImgs[active]) img.src = mapImgs[active];
    else R.child("mapimg/" + active).once("value").then(s => { mapImgs[active] = s.val(); if (maps[active] === m) img.src = s.val() || ""; });
  } else img.src = m.src;
  const gp = m.w / m.cols, grid = $("grid");
  grid.style.backgroundImage = m.grid ? `linear-gradient(to right, rgba(255,255,255,.6) 2px, transparent 2px), linear-gradient(to bottom, rgba(255,255,255,.6) 2px, transparent 2px)` : "none";
  grid.style.backgroundSize = `${gp}px ${gp}px`;
  if (fitted !== active) { fitted = active; fit(); }
  renderTokens(); renderTurn();
}
function applyCurtain() { $("curtain").hidden = DM || !curtain; if (DM) $("curtainbtn").classList.toggle("on", curtain); }

/* ---------- tokens ---------- */
const tokEls = {};
function renderTokens() {
  const box = $("tokens"), gp = g();
  for (const id of Object.keys(tokEls)) { const t = tokens[id]; if (!t || t.map !== active || !visible(t)) { tokEls[id].remove(); delete tokEls[id]; } }
  for (const [id, t] of Object.entries(tokens)) {
    if (t.map !== active || !visible(t)) continue;
    let e = tokEls[id];
    if (!e) {
      e = tokEls[id] = el("div", "tok"); e.dataset.id = id;
      e.addEventListener("pointerdown", tokDown);
      box.append(e);
    }
    const size = (t.size || 1) * gp;
    if (!(dragging && dragging.id === id)) { e.style.left = t.x * gp + "px"; e.style.top = t.y * gp + "px"; }
    e.style.width = e.style.height = size + "px";
    const key = [t.img, t.color, t.name, size].join("|");
    if (e.dataset.key !== key) {
      e.dataset.key = key; e.textContent = "";
      if (t.img) { const im = el("img"); im.src = t.img; im.alt = ""; im.draggable = false; e.append(im); }
      else { const f = el("div", "face", initials(t.name)); f.style.background = t.color || "#555"; f.style.fontSize = size * 0.36 + "px"; e.append(f); }
      e.append(el("div", "nm", t.name));
      const hb = el("div", "hpb"); hb.append(el("i")); e.append(hb);
    }
    const i = e.querySelector(".hpb i"), pct = t.max ? Math.max(0, Math.min(1, t.hp / t.max)) : 1;
    i.style.width = pct * 100 + "%"; i.className = t.hp <= 0 ? "dn" : pct <= 0.5 ? "bl" : "";
    e.classList.toggle("sel", sel === id); e.classList.toggle("act", turn.on && turn.active === id);
    e.classList.toggle("hid", !!t.hidden); e.classList.toggle("down", t.max > 0 && t.hp <= 0);
    e.classList.toggle("mine", canMove(id, t));
  }
}
let lastWrite = 0;
function tokDown(e) {
  e.stopPropagation();
  const id = e.currentTarget.dataset.id, t = tokens[id]; if (!t) return;
  sel = id; renderSel(); renderTokens();
  if (!canMove(id, t)) return;
  const p = toWorld(e), gp = g();
  dragging = { id, el: e.currentTarget, ox: p.x - t.x * gp, oy: p.y - t.y * gp, sx: t.x, sy: t.y, moved: false };
  e.currentTarget.setPointerCapture(e.pointerId);
  e.currentTarget.addEventListener("pointermove", tokMove);
  e.currentTarget.addEventListener("pointerup", tokUp, { once: true });
}
function tokMove(e) {
  if (!dragging) return;
  const p = toWorld(e), gp = g();
  const fx = (p.x - dragging.ox) / gp, fy = (p.y - dragging.oy) / gp;
  dragging.moved = true;
  dragging.el.style.left = fx * gp + "px"; dragging.el.style.top = fy * gp + "px";
  const sq = Math.max(Math.abs(Math.round(fx) - dragging.sx), Math.abs(Math.round(fy) - dragging.sy));
  const ru = $("ruler"); ru.hidden = false; ru.textContent = sq * 5 + " ft";
  ru.style.left = (fx + (tokens[dragging.id].size || 1) / 2) * gp + "px"; ru.style.top = fy * gp + "px";
  if (Date.now() - lastWrite > 120) { lastWrite = Date.now(); R.child("tokens/" + dragging.id).update({ x: fx, y: fy }); }
}
function tokUp(e) {
  const d = dragging; dragging = null; $("ruler").hidden = true;
  d.el.removeEventListener("pointermove", tokMove);
  if (!d.moved) return;
  const p = toWorld(e), gp = g();
  let fx = (p.x - d.ox) / gp, fy = (p.y - d.oy) / gp;
  if (!e.altKey) { fx = Math.round(fx); fy = Math.round(fy); }
  R.child("tokens/" + d.id).update({ x: fx, y: fy });
}

/* ---------- selected token panel ---------- */
function renderSel() {
  const box = $("selbox"), s = $("sel"); const t = tokens[sel];
  if (!t || !visible(t)) { box.hidden = true; return; }
  box.hidden = false; s.textContent = "";
  const head = el("div", "row between"); head.append(el("h3", null, t.name), el("span", "dim", t.kind === "pc" ? "Character" : (t.hidden ? "Hidden" : "")));
  s.append(head);
  const edit = canEdit(sel, t);
  const hp = el("div", "hp"); hp.append(el("b", null, edit ? `${t.hp} / ${t.max}` : hpText(t)));
  if (edit) {
    const inp = el("input"); inp.placeholder = "−5, +3 or =12"; inp.setAttribute("aria-label", "Change HP");
    inp.addEventListener("keydown", ev => {
      if (ev.key !== "Enter") return;
      const v = inp.value.trim().replace("−", "-"); let n;
      if (/^-\d+$/.test(v)) n = t.hp + +v; else if (/^\+\d+$/.test(v)) n = Math.min(t.max, t.hp + +v.slice(1));
      else if (/^=?\d+$/.test(v)) n = +v.replace("=", ""); else return;
      R.child("tokens/" + sel).update({ hp: Math.max(0, n) }); inp.value = "";
    });
    hp.append(inp);
  }
  s.append(hp);
  if (edit) {
    const st = el("div", "stats");
    const field = (label, key, num = true) => {
      const l = el("label", null, label); const i = el("input"); i.type = num ? "number" : "text"; i.value = t[key] ?? "";
      i.addEventListener("change", () => { const v = num ? (i.value === "" ? null : +i.value) : i.value; R.child("tokens/" + sel + "/" + key).set(v); });
      l.append(i); st.append(l);
    };
    field("Max HP", "max"); field("AC", "ac"); field("Init +", "im"); field("Initiative", "init");
    if (DM) { field("Size", "size"); }
    s.append(st);
    const r = el("div", "row wrap");
    const ri = el("button", null, "Roll initiative");
    ri.onclick = () => { const x = postRoll(`1d20${t.im >= 0 ? "+" : ""}${t.im || 0}`, t.name + " initiative"); if (x) R.child("tokens/" + sel + "/init").set(x.total); };
    r.append(ri);
    if (DM) {
      const n = el("label", null, "Name "); const ni = el("input"); ni.value = t.name; ni.onchange = () => R.child("tokens/" + sel + "/name").set(ni.value || t.name); n.append(ni);
      const hid = el("button", t.hidden ? "on" : "", t.hidden ? "Show to players" : "Hide from players");
      hid.onclick = () => R.child("tokens/" + sel + "/hidden").set(!t.hidden);
      const del = el("button", null, "Delete");
      del.onclick = () => { if (del.dataset.arm) { R.child("tokens/" + sel).remove(); sel = null; renderSel(); } else { del.dataset.arm = 1; del.textContent = "Click again to delete"; } };
      r.append(hid, del); s.append(r, n);
    } else s.append(r);
  }
}

/* ---------- turn order ---------- */
function order(forViewer) {
  return Object.entries(tokens)
    .filter(([, t]) => t.map === active && typeof t.init === "number" && (!forViewer || visible(t)))
    .sort((a, b) => b[1].init - a[1].init || (b[1].im || 0) - (a[1].im || 0) || a[1].name.localeCompare(b[1].name));
}
function step(dir) {
  const o = order(false).filter(([, t]) => !(t.kind === "npc" && t.max > 0 && t.hp <= 0));
  if (!o.length) return;
  let i = o.findIndex(([id]) => id === turn.active), round = turn.round || 1;
  if (i < 0) i = dir > 0 ? -1 : 0;
  i += dir;
  if (i >= o.length) { i = 0; round++; } else if (i < 0) { i = o.length - 1; round = Math.max(1, round - 1); }
  R.child("turn").set({ on: true, round, active: o[i][0] });
}
function renderTurn() {
  const ol = $("order"); ol.textContent = "";
  for (const [id, t] of order(true)) {
    const li = el("li", (turn.on && turn.active === id ? "act" : "") + (t.max > 0 && t.hp <= 0 ? " down" : ""));
    li.append(el("span", "in", String(t.init)), el("span", null, t.name + (t.hidden ? " (hidden)" : "")), el("span", "st", hpText(t)));
    li.onclick = () => { sel = id; renderSel(); renderTokens(); };
    ol.append(li);
  }
  if (!ol.children.length) ol.append(el("li", "dim", "Nobody has rolled initiative on this map."));
  $("round").textContent = turn.on ? "Round " + (turn.round || 1) : "";
  const c = $("turnctl"); c.textContent = "";
  if (DM) {
    const rm = el("button", null, "Roll monsters");
    rm.onclick = () => {
      const lines = [];
      for (const [id, t] of Object.entries(tokens)) if (t.map === active && t.kind === "npc" && !(t.max > 0 && t.hp <= 0)) {
        const r = roll(`1d20${(t.im || 0) >= 0 ? "+" : ""}${t.im || 0}`); R.child("tokens/" + id + "/init").set(r.total); lines.push(`${t.name} ${r.total}`);
      }
      if (lines.length) R.child("rolls").push({ who: "DM", expr: "Monster initiative", detail: lines.join(" · "), total: lines.length + " rolled", nat: null, sec: true, t: NOW });
    };
    const st = el("button", "main", turn.on ? "Next" : "Start");
    st.onclick = () => step(1);
    const pv = el("button", null, "Back"); pv.onclick = () => step(-1); pv.disabled = !turn.on;
    const end = el("button", null, "End fight");
    end.onclick = () => {
      R.child("turn").set({ on: false });
      for (const [id, t] of Object.entries(tokens)) if (t.map === active && t.init != null) R.child("tokens/" + id + "/init").remove();
    };
    c.append(rm, st, pv, end);
  } else if (turn.on && turn.active === meId) {
    const done = el("button", "main", "End my turn"); done.onclick = () => step(1); c.append(done);
  }
}

/* ---------- who am I ---------- */
function renderMe() {
  const w = $("whoami");
  if (DM) { w.textContent = "DM"; return; }
  const t = tokens[meId];
  w.textContent = t ? t.name + " ▾" : "Pick your character ▾";
  w.style.cursor = "pointer"; w.onclick = openPick;
  if (!t && !$("pick").dataset.shown && Object.keys(tokens).length) openPick();
}
function openPick() {
  const m = $("pick"), list = $("picklist"); list.textContent = ""; m.dataset.shown = 1;
  for (const [id, t] of Object.entries(tokens)) if (t.kind === "pc") {
    const b = el("button", null, t.name); b.onclick = () => { meId = id; localStorage.setItem("kt_me", id); m.hidden = true; renderAll(); };
    list.append(b);
  }
  const w = el("button", null, "Just watching"); w.onclick = () => { meId = null; localStorage.removeItem("kt_me"); m.hidden = true; renderAll(); };
  list.append(w); m.hidden = false;
}

/* ---------- DM tools ---------- */
function renderMapSel() {
  const s = $("mapsel"); s.textContent = "";
  for (const [id, m] of Object.entries(maps)) { const o = el("option", null, m.name); o.value = id; s.append(o); }
  s.value = active || "";
}
if (DM) {
  $("mapsel").onchange = e => R.child("active").set(e.target.value);
  $("curtainbtn").onclick = () => R.child("curtain").set(!curtain);
  $("gridbtn").onclick = () => { if (active) R.child("maps/" + active + "/grid").set(!(maps[active] && maps[active].grid)); };
  $("syncbtn").onclick = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    R.child("view").set({ map: active, cx: (W / 2 - view.tx) / view.s, cy: (H / 2 - view.ty) / view.s, s: view.s, t: NOW });
  };
  $("clearlog").onclick = () => R.child("rolls").remove();
  const ts = $("tokimgsel");
  ts.append(Object.assign(el("option", null, "Plain circle with initials"), { value: "" }));
  for (const f of TOKEN_FILES) ts.append(Object.assign(el("option", null, f.replace(/-/g, " ")), { value: "tokens/" + f + ".png" }));
  // party button
  const bring = el("button", null, "Bring party here");
  bring.onclick = () => {
    const c = viewCenterCell(); let k = 0;
    for (const [id, t] of Object.entries(tokens)) if (t.kind === "pc" && t.map !== "offstage") R.child("tokens/" + id).update({ map: active, x: c.x + (k++ % 3), y: c.y + Math.floor(k / 3) });
  };
  $("syncbtn").after(bring);
  $("addtok").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    let img = fd.get("img") || null; const file = fd.get("file");
    if (file && file.size) img = await shrink(file, 256, "image/webp");
    const n = Math.max(1, Math.min(12, +fd.get("n") || 1)), c = viewCenterCell(), base = fd.get("name").trim();
    for (let i = 0; i < n; i++) {
      R.child("tokens").push({ name: n > 1 ? `${base} ${i + 1}` : base, kind: "npc", img, color: "#6b5d4f", hp: +fd.get("hp") || 0, max: +fd.get("hp") || 0,
        ac: +fd.get("ac") || 10, im: +fd.get("im") || 0, map: active, x: c.x + i, y: c.y, size: +fd.get("size") || 1, hidden: !!fd.get("hidden") });
    }
    f.reset();
  });
  $("addmap").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, fd = new FormData(f), file = fd.get("file");
    if (!file || !file.size) return;
    const btn = f.querySelector("button"); btn.textContent = "Uploading…"; btn.disabled = true;
    try {
      const url = await shrink(file, 3000, "image/jpeg"); const dim = await imgSize(url);
      const id = R.child("maps").push().key;
      await R.child("mapimg/" + id).set(url);
      await R.child("maps/" + id).set({ name: fd.get("name"), src: "db", cols: Math.max(1, +fd.get("cols") || 20), w: dim.w, h: dim.h, grid: true });
      mapImgs[id] = url; await R.child("active").set(id); f.reset();
      btn.textContent = "Add map";
    } catch (err) { btn.textContent = "Failed: " + err.message + ". Try again"; }
    btn.disabled = false;
  });
}
function viewCenterCell() { const gp = g(); return { x: Math.round(((stage.clientWidth / 2 - view.tx) / view.s) / gp), y: Math.round(((stage.clientHeight / 2 - view.ty) / view.s) / gp) }; }
function imgSize(url) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => no(new Error("bad image")); i.src = url; }); }
async function shrink(file, max, type) {
  const url = URL.createObjectURL(file); const dim = await imgSize(url);
  const k = Math.min(1, max / Math.max(dim.w, dim.h)), c = document.createElement("canvas");
  c.width = Math.round(dim.w * k); c.height = Math.round(dim.h * k);
  const i = new Image(); i.src = url; await i.decode(); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url); return c.toDataURL(type, 0.82);
}

/* ---------- wiring ---------- */
function renderAll() { renderTokens(); renderSel(); renderTurn(); renderMe(); }
async function seed() {
  const s = await R.child("seeded").once("value"); if (s.val()) return;
  await R.update({ maps: PRESET_MAPS, tokens: PRESET_TOKENS, active: "drains", curtain: false, turn: { on: false }, seeded: true });
}
firebase.auth().signInAnonymously().then(async () => {
  db.ref(".info/connected").on("value", s => conn(s.val() ? "Live" : "Reconnecting…"));
  if (DM) await seed();
  R.child("maps").on("value", s => { maps = s.val() || {}; if (DM) renderMapSel(); applyMap(); });
  R.child("active").on("value", s => { active = s.val(); fitted = null; sel = null; renderSel(); applyMap(); });
  R.child("curtain").on("value", s => { curtain = !!s.val(); applyCurtain(); });
  R.child("tokens").on("value", s => { tokens = s.val() || {}; renderAll(); });
  R.child("turn").on("value", s => { turn = s.val() || {}; renderTokens(); renderTurn(); });
  R.child("ping").on("value", s => showPing(s.val()));
  if (!DM) R.child("view").on("value", s => {
    const v = s.val(); if (!v || v.map !== active || Date.now() - (v.t || 0) > 10000) return;
    view.s = v.s; view.tx = stage.clientWidth / 2 - v.cx * v.s; view.ty = stage.clientHeight / 2 - v.cy * v.s; applyView();
  });
  const rq = R.child("rolls").limitToLast(60);
  rq.on("child_added", s => addLog(s.key, s.val()));
  rq.on("child_removed", s => { const li = $("r-" + s.key); if (li) li.remove(); });
}).catch(e => conn("Couldn't sign in: " + (e.code || e.message)));
})();
