"use strict";
const $ = (id) => document.getElementById(id);
const box = $("box"), prompt = $("prompt"), kbEl = $("kb");
const IDLE_MS = 3000;      // free mode: clock pauses after this long without typing
const touch = matchMedia("(pointer: coarse)").matches;

const store = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem("sk_" + k)) ?? fallback; } catch (e) { return fallback; } },
  set(k, v) { try { localStorage.setItem("sk_" + k, JSON.stringify(v)); } catch (e) {} },
};

const settings = Object.assign({ mode: "free", lang: "banglish", time: 30, assisted: true }, store.get("settings", {}));
let run;

/* ---------- helpers ---------- */
const ownKeyboard = () => touch && !settings.assisted;

// Only English letters, numbers, punctuation and new lines. Phones like "smart" punctuation, so convert it.
function clean(s) {
  return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-")
    .replace(/…/g, "...").replace(/\u00a0/g, " ").replace(/[^\x20-\x7e\n]/g, "");
}

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function notice(text) {
  $("notice").textContent = text;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => ($("notice").textContent = ""), 2500);
}

/* ---------- a run ---------- */
function reset(focus) {
  if (run) clearInterval(run.timer);
  const practice = settings.mode === "practice";
  if (practice && !settings.time) settings.time = 30;
  run = { value: "", target: "", started: false, done: false, active: 0, last: 0, tick: 0,
    typed: 0, right: 0, backs: 0, misses: {}, samples: [] };
  if (practice) addText();

  document.body.classList.toggle("practice", practice);
  $("stage").hidden = false;
  $("result").hidden = true;
  $("lang").hidden = !practice;
  $("open").hidden = practice;
  $("accBox").hidden = !practice;
  $("topicRow").hidden = practice;
  $("finish").hidden = practice;
  box.value = "";
  box.placeholder = practice ? "" : "Start typing... ja mone ashe likho.";
  prompt.scrollTop = 0;

  for (const [id, value] of [["mode", settings.mode], ["lang", settings.lang], ["time", String(settings.time)]]) {
    for (const b of $(id).children) b.setAttribute("aria-pressed", b.dataset.v === value);
  }
  setupInput();
  render();
  updateStats();
  if (focus) box.focus({ preventScroll: true });
}

function setupInput() {
  const own = ownKeyboard(), practice = settings.mode === "practice";
  $("assist").hidden = !touch;
  $("assist").setAttribute("aria-pressed", settings.assisted);
  $("assistHint").hidden = !touch;
  $("assistHint").textContent = settings.assisted ? "On: your phone's keyboard." : "Off: the Speed Koto keyboard.";
  box.setAttribute("inputmode", own ? "none" : "text");
  const plain = !touch || practice;
  box.spellcheck = !plain;
  box.setAttribute("autocorrect", touch && settings.assisted ? "on" : "off");
  box.setAttribute("autocapitalize", touch && settings.assisted && !(practice && settings.lang === "banglish") ? "sentences" : "off");
  box.setAttribute("autocomplete", "off");
  if (!own) showKeyboard(false);
}

function addText() {
  while (run.target.length - run.value.length < 400) {
    run.target += (run.target ? " " : "") + shuffled(TEXTS[settings.lang]).join(" ");
  }
}

// Move the clock forward. Practice uses real time; free mode skips long pauses.
function advance() {
  if (!run.started || run.done) return;
  const now = performance.now();
  const until = settings.mode === "practice" ? now : Math.min(now, run.last + IDLE_MS);
  run.active += Math.max(0, until - run.tick);
  run.tick = now;
  if (settings.time) run.active = Math.min(run.active, settings.time * 1000);
  const second = Math.floor(run.active / 1000);
  while (run.samples.length < second) run.samples.push(score());
}

function score() {
  if (settings.mode === "free") return countable(run.value);
  let n = 0;
  for (let i = 0; i < run.value.length; i++) if (run.value[i] === run.target[i]) n++;
  return n;
}

const wpmNow = () => (run.active >= 1000 ? score() / 5 / (run.active / 60000) : 0);
const accuracy = () => (run.typed ? (run.right / run.typed) * 100 : 100);

// Every change to the text goes through here
function changed(next) {
  const prev = run.value;
  if (next === prev || run.done) return;
  let start = 0;
  while (start < prev.length && start < next.length && prev[start] === next[start]) start++;
  let end = 0;
  while (end < prev.length - start && end < next.length - start && prev[prev.length - 1 - end] === next[next.length - 1 - end]) end++;
  const added = next.slice(start, next.length - end);

  advance();
  const now = performance.now();
  if (!run.started) {
    run.started = true;
    run.tick = now;
    run.timer = setInterval(tick, 100);
  }
  run.last = run.tick = now;

  if (next.length < prev.length) run.backs++;
  if (settings.mode === "practice") {
    [...added].forEach((c, i) => {
      const expected = run.target[start + i];
      run.typed++;
      if (c === expected) run.right++;
      else run.misses[expected] = (run.misses[expected] || 0) + 1;
    });
  }
  run.value = next;
  if (settings.mode === "practice") addText();
  render();
  updateStats();
}

function tick() {
  advance();
  updateStats();
  if (settings.time && run.active >= settings.time * 1000) finish();
}

function updateStats() {
  $("wpm").textContent = Math.round(wpmNow());
  $("acc").textContent = Math.floor(accuracy()) + "%";
  const seconds = run.active / 1000;
  $("clock").textContent = settings.time ? Math.ceil(settings.time - seconds) : Math.floor(seconds);
  $("clockLabel").textContent = settings.time ? "seconds left" : "seconds typing";
}

/* ---------- practice text ---------- */
function render() {
  if (settings.mode !== "practice") return;
  const at = run.value.length;
  const from = Math.max(0, run.target.lastIndexOf(" ", Math.max(0, at - 150)) + 1);
  const words = run.target.slice(from, at + 250).split(/(?<= )/);
  let i = from, html = "";
  for (const word of words) {
    html += '<span class="word">';
    for (const c of word) {
      const cls = i < at ? (run.value[i] === c ? "ok" : "bad") : i === at ? "cur" : "";
      const shown = c === "<" ? "&lt;" : c === "&" ? "&amp;" : c;
      html += `<span class="${cls}">${shown}</span>`;
      i++;
    }
    html += "</span>";
  }
  prompt.innerHTML = html;
  // keep the line being typed in the middle
  const cur = prompt.querySelector(".cur");
  if (cur) prompt.scrollTop = Math.max(0, cur.offsetTop - cur.offsetHeight * 1.8);
}

/* ---------- results ---------- */
function finish() {
  if (!run.started || run.done) return;
  advance();
  run.done = true;
  clearInterval(run.timer);
  box.blur();
  showKeyboard(false);

  const practice = settings.mode === "practice";
  const seconds = run.active / 1000;
  const wpm = seconds >= 1 ? Math.round(wpmNow()) : 0;
  const chars = run.samples.concat(score());
  // speed in each moment, averaged over 3 seconds
  const speeds = run.samples.map((n, i) => {
    const back = Math.max(-1, i - 3);
    return Math.max(0, ((n - (back < 0 ? 0 : chars[back])) / 5) * (60 / (i - back)));
  });
  const top = Math.round(Math.max(wpm, ...speeds.slice(2)));
  const input = !touch ? "laptop" : settings.assisted ? "assisted" : "own keyboard";
  const label = [practice ? "Practice " + settings.lang : "Free Write", settings.time ? settings.time + "s" : "open", input].join(" · ");

  const eligible = seconds >= 10 && (!practice || accuracy() >= 90);
  const bests = store.get("best", {});
  const old = bests[label] || 0;
  const isBest = eligible && wpm > old;
  if (isBest) { bests[label] = wpm; store.set("best", bests); }

  $("resultTag").textContent = label;
  $("rWpm").textContent = wpm;
  $("rBest").textContent = isBest ? "New personal best!"
    : !eligible ? (seconds < 10 ? "Type for at least 10 seconds to set a best score." : "You need 90% accuracy to set a best score.")
    : "Personal best: " + old + " WPM";

  const words = run.value.trim() ? run.value.trim().split(/\s+/).length : 0;
  const cards = [["top speed", top], practice ? ["accuracy", Math.floor(accuracy()) + "%"] : ["words", words],
    practice ? ["mistakes", run.typed - run.right] : ["characters", run.value.length],
    ["deletes", run.backs], ["time", Math.round(seconds) + "s"]];
  $("rCards").innerHTML = cards.map(([name, v]) => `<div><b>${v}</b><span>${name}</span></div>`).join("");

  const weak = Object.entries(run.misses).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([c, n]) => `${c === " " ? "space" : c} (${n})`);
  const skipped = practice ? 0 : run.value.length - countable(run.value);
  $("rKeys").textContent = weak.length ? "Keys you missed most: " + weak.join(", ")
    : skipped > 2 ? skipped + " characters didn't count (repeats or random keys)." : "";
  makeCard(wpm, (practice ? "Practice " + (settings.lang === "banglish" ? "Banglish" : "English") : "Free Write"));
  draw(speeds);

  const runs = store.get("runs", []);
  runs.unshift({ label, wpm, when: Date.now() });
  store.set("runs", runs.slice(0, 10));
  showHistory();

  $("stage").hidden = true;
  $("result").hidden = false;
  $("shareNote").textContent = "";
  // Leaderboard: Free Write only, and at least 15 seconds so a short burst can't top it
  entry = !practice && wpm > 0 && seconds >= 15
    ? { wpm, seconds: Math.round(seconds), input: !touch ? "laptop" : settings.assisted ? "phone keyboard" : "our keyboard" }
    : null;
  $("push").hidden = !entry;
  $("push").disabled = false;
  $("push").textContent = "Add to leaderboard";
  if (!practice && !entry) $("shareNote").textContent = "Type for at least 15 seconds to join the leaderboard.";
  $("result").scrollIntoView({ block: "start" });
}

function draw(speeds) {
  const max = Math.max(20, ...speeds) * 1.1;
  const x = (i) => 36 + (speeds.length > 1 ? (i / (speeds.length - 1)) * 554 : 277);
  const y = (v) => 160 - (v / max) * 145;
  const grid = [0, 0.5, 1].map((f) => {
    const v = Math.round((max / 1.1) * f);
    return `<line x1="36" x2="590" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="4" y="${y(v) + 4}">${v}</text>`;
  }).join("");
  const points = speeds.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  $("graph").innerHTML = grid +
    `<polyline fill="none" stroke="var(--green)" stroke-width="3" stroke-linejoin="round" points="${points}"/>` +
    `<text x="36" y="176">1s</text><text x="590" y="176" text-anchor="end">${speeds.length}s</text>`;
}

function showHistory() {
  const runs = store.get("runs", []);
  $("history").hidden = !runs.length;
  $("runs").innerHTML = "";
  for (const r of runs) {
    const li = document.createElement("li");
    const left = document.createElement("span"), right = document.createElement("b");
    left.textContent = r.label + " · " + new Date(r.when).toLocaleDateString();
    right.textContent = r.wpm + " WPM";
    li.append(left, right);
    $("runs").append(li);
  }
}

/* ---------- share ---------- */
const SITE = "https://speedkoto.pages.dev";
let card = null;      // made when the run ends, so sharing can start right on tap

async function makeCard(wpm, label) {
  card = null;
  try { await document.fonts.load("700 100px 'Bricolage Grotesque'"); await document.fonts.load("500 40px Figtree"); } catch (e) {}
  const c = document.createElement("canvas");
  c.width = c.height = 1080;
  const g = c.getContext("2d");
  const text = (s, y, size, color, family = "Figtree", weight = 500) => {
    g.font = `${weight} ${size}px '${family}', Arial, sans-serif`;
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(s, 540, y);
  };
  g.fillStyle = "#1b1e1d"; g.fillRect(0, 0, 1080, 1080);
  g.strokeStyle = "#343a37"; g.lineWidth = 4; g.strokeRect(50, 50, 980, 980);
  text("Speed Koto?", 190, 72, "#6fcf97", "Bricolage Grotesque", 700);
  text("My typing speed is", 350, 48, "#dde2df");
  text(String(wpm), 650, 320, "#6fcf97", "Bricolage Grotesque", 700);
  text("WPM", 740, 70, "#dde2df", "Bricolage Grotesque", 700);
  text(label, 830, 38, "#9ba39f");
  text("Tomar koto?  speedkoto.pages.dev", 965, 40, "#dde2df");
  const message = `My typing speed is ${wpm} WPM. Tomar koto? ${SITE}`;
  c.toBlob((blob) => { if (blob) card = { blob, message }; }, "image/png");
}

$("share").addEventListener("click", async () => {
  if (!card) return;
  const file = new File([card.blob], "speedkoto.png", { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: card.message });
  } catch (e) {
    if (e.name === "AbortError") return;      // closed the share menu
  }
  // No share menu (most laptops): save the picture and copy the text
  const a = document.createElement("a");
  a.href = URL.createObjectURL(card.blob);
  a.download = "speedkoto.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  let copied = false;
  try { await navigator.clipboard.writeText(card.message); copied = true; } catch (e) {}
  $("shareNote").textContent = copied ? "Picture saved and message copied." : "Picture saved.";
});

/* ---------- leaderboard ---------- */
let entry = null;     // the finished score that can be added

function playerId() {
  let id = store.get("player", "");
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    store.set("player", id);
  }
  return id;
}

async function loadBoard() {
  try {
    const res = await fetch("/api/leaderboard");
    if (!res.ok) return;
    const { scores } = await res.json();
    $("leaders").innerHTML = "";
    for (const s of scores) {
      const li = document.createElement("li");
      const name = document.createElement("span"), how = document.createElement("small"), wpm = document.createElement("b");
      name.textContent = s.name;              // textContent, so names are never run as HTML
      how.textContent = s.input;
      wpm.textContent = s.wpm + " WPM";
      name.append(how);
      li.append(name, wpm);
      $("leaders").append(li);
    }
    if (!scores.length) $("leaders").textContent = "No scores yet. Be the first!";
    $("board").hidden = false;
  } catch (e) {}       // offline or opened as a file: no leaderboard
}

$("push").addEventListener("click", () => {
  $("playerName").value = store.get("name", "");
  $("nameError").textContent = "";
  $("nameBox").showModal();
});
$("cancel").addEventListener("click", () => $("nameBox").close());
$("nameForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const sending = entry, name = $("playerName").value.trim();
  if (!sending) return;
  $("send").disabled = true;
  try {
    const res = await fetch("/api/leaderboard", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: playerId(), name, ...sending }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    store.set("name", name);
    $("nameBox").close();
    $("push").disabled = true;
    $("push").textContent = "Added ✓";
    if (data.best > sending.wpm) $("shareNote").textContent = `The leaderboard keeps your best: ${data.best} WPM.`;
    await loadBoard();
  } catch (err) {
    $("nameError").textContent = err instanceof TypeError || err instanceof SyntaxError
      ? "Couldn't reach the leaderboard. Try again." : err.message;
  }
  $("send").disabled = false;
});

/* ---------- input ---------- */
box.addEventListener("input", () => {
  const next = clean(box.value);
  if (next !== box.value) {
    const caret = Math.max(0, box.selectionStart - (box.value.length - next.length));
    box.value = next;
    box.setSelectionRange(caret, caret);
    notice("Only English and Banglish letters, numbers and punctuation.");
  }
  changed(next);
});

const noPaste = (e) => { e.preventDefault(); notice("Pasting is off. Type it yourself!"); };
box.addEventListener("paste", noPaste);
box.addEventListener("drop", noPaste);
box.addEventListener("beforeinput", (e) => {
  if (/insertFromPaste|insertFromDrop/.test(e.inputType)) noPaste(e);
  else if (e.data && e.data.length > 40) noPaste(e);           // clipboard chips on phone keyboards
  else if (ownKeyboard() || run.done) e.preventDefault();
});
box.addEventListener("keydown", (e) => {
  if (e.repeat && e.key.length === 1) e.preventDefault();      // held-down keys
});
// Practice is typed in order, so keep the cursor at the end
document.addEventListener("selectionchange", () => {
  if (settings.mode === "practice" && document.activeElement === box &&
      (box.selectionStart !== box.value.length || box.selectionEnd !== box.value.length)) {
    box.setSelectionRange(box.value.length, box.value.length);
  }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("nameBox").open) reset(true); });

/* ---------- our keyboard ---------- */
function edit(remove, insert) {
  if (run.done) return;
  const end = box.selectionEnd;
  let start = box.selectionStart;
  if (start === end) start = Math.max(0, start - remove);
  box.setRangeText(insert, start, end, "end");
  changed(box.value);
  autoCapital();
  box.blur(); box.focus({ preventScroll: true });              // scrolls the cursor into view
}

// Practice follows the given text; Free Write capitalizes new sentences
function autoCapital() {
  const before = box.value.slice(0, box.selectionStart);
  keyboard.autoShift(settings.mode === "practice"
    ? /[A-Z]/.test(run.target[before.length] || "")
    : before === "" || /([.!?]\s|\n)$/.test(before));
}

let lastSpace = 0;
const keyboard = createKeyboard(kbEl, {
  onChar: (c) => edit(0, c),
  onBackspace: () => edit(1, ""),
  onResize: () => showKeyboard(true),
  onHide: () => { showKeyboard(false); box.blur(); },
  onSpace: () => {
    const before = box.value.slice(0, box.selectionStart);
    // double space gives a full stop (Free Write only)
    const stop = settings.mode === "free" && Date.now() - lastSpace < 700 && /[A-Za-z0-9] $/.test(before);
    lastSpace = stop ? 0 : Date.now();
    stop ? edit(1, ". ") : edit(0, " ");
  },
});

// While our keyboard is open there is one extra history entry,
// so the phone's Back button closes the keyboard instead of leaving the site.
let popping = false;

function showKeyboard(show) {
  const wasOpen = !kbEl.hidden;
  kbEl.hidden = !show;
  document.body.classList.toggle("kb-open", show);
  if (show && !history.state?.kb) history.pushState({ kb: true }, "");
  else if (!show && wasOpen && history.state?.kb && !popping) { popping = true; history.back(); }
  if (!show) keyboard.closeSettings();
  document.body.style.paddingBottom = show ? kbEl.offsetHeight + "px" : "";
}

window.addEventListener("popstate", () => {
  if (popping) {                       // our own history.back()
    popping = false;
    if (!kbEl.hidden) history.pushState({ kb: true }, "");
  } else if (!kbEl.hidden) {           // the person pressed Back
    popping = true;
    showKeyboard(false);
    popping = false;
    box.blur();
  }
});
if (history.state?.kb) history.replaceState(null, "");   // left over after a reload

// A tap on the box brings the keyboard back if it is still focused
box.addEventListener("click", () => { if (ownKeyboard() && kbEl.hidden && !run.done) showKeyboard(true); });

box.addEventListener("focus", () => {
  if (!touch) return;
  const wasHidden = kbEl.hidden;
  if (ownKeyboard()) {
    showKeyboard(true);
    if (wasHidden) autoCapital();
  }
  // keep speed and text box above the keyboard
  if (!ownKeyboard() || wasHidden) setTimeout(() => $("stage").scrollIntoView({ block: "start" }), 250);
});
box.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== box) showKeyboard(false); }, 300));

/* ---------- buttons ---------- */
function choose(id, key) {
  $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    settings[key] = key === "time" ? Number(b.dataset.v) : b.dataset.v;
    store.set("settings", settings);
    reset(!touch);
  });
}
choose("mode", "mode");
choose("lang", "lang");
choose("time", "time");

$("assist").addEventListener("click", () => {
  settings.assisted = !settings.assisted;
  store.set("settings", settings);
  reset(false);
});
$("restart").addEventListener("click", () => reset(true));
$("again").addEventListener("click", () => reset(true));
$("finish").addEventListener("click", () => {
  if (run.started) finish();
  else notice("Type something first.");
});

let topic = Math.floor(Math.random() * TOPICS.length);
const showTopic = () => ($("topic").textContent = "Idea: " + TOPICS[topic++ % TOPICS.length]);
$("nextTopic").addEventListener("click", showTopic);

$("clear").addEventListener("click", () => {
  if (!confirm("Delete your history and best scores on this device?")) return;
  store.set("runs", []);
  store.set("best", {});
  showHistory();
});

const themeSwitch = () => $("theme").setAttribute("aria-checked", document.documentElement.getAttribute("data-theme") !== "light");
themeSwitch();   // checked means dark
$("theme").addEventListener("click", () => {
  const light = document.documentElement.getAttribute("data-theme") !== "light";
  if (light) document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  try { localStorage.setItem("theme", light ? "light" : "dark"); } catch (e) {}
  themeSwitch();
});

showTopic();
showHistory();
loadBoard();
reset(!touch);
