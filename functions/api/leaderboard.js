// Cloudflare Pages Function: /api/leaderboard
// One row per device, keeping its best Free Write score. Needs a D1 binding named DB.
const INPUTS = ["laptop", "phone keyboard", "our keyboard"];
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    "SELECT name, wpm, input FROM scores ORDER BY wpm DESC, created ASC LIMIT 100"
  ).all();
  return reply({ scores: results });
}

export async function onRequestPost({ env, request }) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply({ error: "Not allowed." }, 403);
  let body;
  try { body = await request.json(); } catch (e) { return reply({ error: "Bad request." }, 400); }
  const { id, name, wpm, seconds, input } = body || {};
  const clean = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";

  // Basic checks only. A determined cheater can still send a fake score.
  if (!/^[\x20-\x7e]{2,20}$/.test(clean)) return reply({ error: "Name: 2 to 20 English letters or numbers." }, 400);
  if (typeof id !== "string" || !/^[a-z0-9-]{8,40}$/i.test(id)) return reply({ error: "Bad request." }, 400);
  if (!Number.isInteger(wpm) || wpm < 1 || wpm > 250) return reply({ error: "That score can't be added." }, 400);
  if (!(seconds >= 15) || !INPUTS.includes(input)) return reply({ error: "That score can't be added." }, 400);

  await env.DB.prepare(
    `INSERT INTO scores (id, name, wpm, input, created) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(id) DO UPDATE SET name = ?2,
       input = CASE WHEN ?3 > wpm THEN ?4 ELSE input END,
       created = CASE WHEN ?3 > wpm THEN ?5 ELSE created END,
       wpm = MAX(wpm, ?3)`
  ).bind(id, clean, wpm, input, Date.now()).run();
  const row = await env.DB.prepare("SELECT wpm FROM scores WHERE id = ?1").bind(id).first();
  return reply({ best: row.wpm });
}
