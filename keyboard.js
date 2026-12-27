// Our own on-screen keyboard, used when "Assisted" is off.
// It reports key presses through: onChar(c), onBackspace(), onSpace().
function createKeyboard(el, on) {
  const PAGES = {
    abc: ["qwertyuiop", "asdfghjkl", "zxcvbnm"],
    sym: ["@#$_&-+()/", "*\"':;!?%=", "<>{}[]\\"],
  };
  // Hold a key to get the small symbol in its corner
  const ALT = { q: "%", w: "\\", e: "|", r: "=", t: "[", y: "]", u: "<", i: ">", o: "{", p: "}",
    a: "@", s: "#", d: "$", f: "_", g: "&", h: "-", j: "+", k: "(", l: ")",
    z: "*", x: "\"", c: "'", v: ":", b: ";", n: "!", m: "?" };
  // Settings, named like Gboard's. Saved on this device.
  const SIZES = [["Extra short", 42], ["Short", 46], ["Mid-short", 50], ["Normal", 54], ["Mid-tall", 59], ["Tall", 64], ["Extra tall", 70]];
  const DELAYS = [200, 300, 400, 500];
  const prefs = { size: 3, numbers: true, borders: true, popup: true, vibrate: true, delay: 300 };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem("sk_kb"))); } catch (e) {}
  let settingsOpen = false;
  let page = "abc", shift = false, caps = false, lastShift = 0;
  let pending = null;           // a character key that is still held down
  let repeatTimer = null;

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const key = (act, label, cls = "") =>
    `<button type="button" class="key ${cls}" data-act="${act}" tabindex="-1"><span>${label}</span></button>`;
  const charKey = (c) => {
    const shown = page === "abc" && (shift || caps) ? c.toUpperCase() : c;
    const hint = page === "abc" && ALT[c] ? `<small>${esc(ALT[c])}</small>` : "";
    return `<button type="button" class="key char" data-c="${esc(c)}" data-pop="${esc(shown)}" tabindex="-1"><span>${esc(shown)}</span>${hint}</button>`;
  };

  const opt = (name, label, cls = "") => `<button type="button" class="opt ${cls}" data-set="${name}" tabindex="-1">${label}</button>`;
  const toggle = (name, label) =>
    `<div class="pref"><span>${label}</span>${opt(name, prefs[name] ? "On" : "Off", prefs[name] ? "on" : "")}</div>`;
  const stepper = (name, label, value) =>
    `<div class="pref"><span>${label}</span><span class="stepper">${opt(name + "-", "−")}<b>${value}</b>${opt(name + "+", "+")}</span></div>`;

  function change(name) {
    const step = name.endsWith("+") ? 1 : -1;
    const within = (i, list) => Math.min(list.length - 1, Math.max(0, i));
    if (name.startsWith("size")) prefs.size = within(prefs.size + step, SIZES);
    else if (name.startsWith("delay")) prefs.delay = DELAYS[within(DELAYS.indexOf(prefs.delay) + step, DELAYS)];
    else prefs[name] = !prefs[name];
    try { localStorage.setItem("sk_kb", JSON.stringify(prefs)); } catch (e) {}
    draw();
    on.onResize();
  }

  function draw() {
    el.style.setProperty("--kh", SIZES[prefs.size][1] + "px");
    el.classList.toggle("flat", !prefs.borders);
    el.classList.toggle("nopop", !prefs.popup);
    const [r1, r2, r3] = PAGES[page].map((r) => [...r].map(charKey).join(""));
    const pad = page === "abc" ? '<span class="key spacer"></span>' : "";
    const panel = !settingsOpen ? "" : `<div class="panel">` +
      stepper("size", "Keyboard height", SIZES[prefs.size][0]) +
      toggle("numbers", "Number row") + toggle("borders", "Key borders") +
      toggle("popup", "Pop-up on keypress") + toggle("vibrate", "Vibrate on keypress") +
      stepper("delay", "Long-press delay", prefs.delay + " ms") + `</div>`;
    const numbers = prefs.numbers || page === "sym";
    el.innerHTML =
      `<div class="bar">${opt("open", settingsOpen ? "✓ Done" : "⚙ Settings")}${opt("hide", "⌄ Hide")}</div>` + panel +
      (numbers ? `<div class="row num">${[..."1234567890"].map(charKey).join("")}</div>` : "") +
      `<div class="row">${r1}</div>` +
      `<div class="row">${pad}${r2}${pad}</div>` +
      `<div class="row">` +
        (page === "abc" ? key("shift", caps ? "⇪" : "⇧", "wide" + (shift || caps ? " lock" : "")) : "") +
        r3 + key("back", "⌫", "wide") + `</div>` +
      `<div class="row">` +
        key("page", page === "abc" ? "?123" : "ABC", "wide") + charKey(",") +
        key("space", "space", "space") + charKey(".") + key("enter", "↵", "wide") + `</div>`;
  }

  function commit() {
    if (!pending) return;
    const { btn, char } = pending;
    clearTimeout(pending.timer);
    pending = null;
    btn.classList.remove("down");
    on.onChar(char);
    if (shift && !caps) { shift = false; draw(); }
  }

  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();          // keep the text box focused
    const btn = e.target.closest("button");
    commit();                    // fast typing: finish the previous key first
    if (!btn) return;
    const set = btn.dataset.set;
    if (set === "hide") { settingsOpen = false; draw(); on.onHide(); return; }
    if (set === "open") { settingsOpen = !settingsOpen; draw(); on.onResize(); return; }
    if (set) { change(set); return; }
    if (prefs.vibrate && navigator.vibrate) navigator.vibrate(8);
    const act = btn.dataset.act;

    if (!act) {
      const c = btn.dataset.c;
      btn.classList.add("down");
      pending = { btn, id: e.pointerId, char: page === "abc" && (shift || caps) ? c.toUpperCase() : c };
      if (page === "abc" && ALT[c]) {
        pending.timer = setTimeout(() => {
          pending.char = ALT[c];
          btn.dataset.pop = ALT[c];
        }, prefs.delay);
      }
    } else if (act === "back") {
      btn.classList.add("down");
      on.onBackspace();
      repeatTimer = setTimeout(function again() { on.onBackspace(); repeatTimer = setTimeout(again, 60); }, 400);
    } else if (act === "space") {
      btn.classList.add("down");
      on.onSpace();
    } else if (act === "enter") {
      on.onChar("\n");
    } else if (act === "shift") {
      const now = Date.now();
      if (caps) { caps = shift = false; }
      else if (shift && now - lastShift < 350) { caps = true; }
      else { shift = !shift; }
      lastShift = now;
      draw();
    } else if (act === "page") {
      page = page === "abc" ? "sym" : "abc";
      draw();
    }
  });

  const release = (e) => {
    clearTimeout(repeatTimer);
    if (pending && pending.id === e.pointerId) commit();
    el.querySelectorAll(".key.down").forEach((b) => { if (!pending || b !== pending.btn) b.classList.remove("down"); });
  };
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  el.addEventListener("contextmenu", (e) => e.preventDefault());

  draw();
  return {
    closeSettings() { if (settingsOpen) { settingsOpen = false; draw(); } },
    // Capital letter at the start of a sentence, like phone keyboards do
    autoShift(want) {
      if (caps || pending) return;
      if (want !== shift) { shift = want; draw(); }
    },
  };
}
