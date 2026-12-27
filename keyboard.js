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

  function draw() {
    const [r1, r2, r3] = PAGES[page].map((r) => [...r].map(charKey).join(""));
    const pad = page === "abc" ? '<span class="key spacer"></span>' : "";
    el.innerHTML =
      `<div class="row num">${[..."1234567890"].map(charKey).join("")}</div>` +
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
    if (navigator.vibrate) navigator.vibrate(8);
    const act = btn.dataset.act;

    if (!act) {
      const c = btn.dataset.c;
      btn.classList.add("down");
      pending = { btn, id: e.pointerId, char: page === "abc" && (shift || caps) ? c.toUpperCase() : c };
      if (page === "abc" && ALT[c]) {
        pending.timer = setTimeout(() => {
          pending.char = ALT[c];
          btn.dataset.pop = ALT[c];
        }, 350);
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
    // Capital letter at the start of a sentence, like phone keyboards do
    autoShift(want) {
      if (caps || pending) return;
      if (want !== shift) { shift = want; draw(); }
    },
  };
}
