'use strict';
// Læser skridt fra Sundheds eksport (zip med en stor xml-fil). Alt sker på telefonen, og filen læses lidt ad gangen.

/** Finder eksportens xml-fil i en zip og giver den som en strøm. */
async function openExport(file) {
  const head = new DataView(await file.slice(0, 4).arrayBuffer());
  if (file.size < 22 || head.getUint32(0, true) !== 0x04034b50) return { stream: file.stream(), size: file.size };
  const tailAt = Math.max(0, file.size - 65557), tail = new DataView(await file.slice(tailAt).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('zip');
  const count = tail.getUint16(end + 10, true), dirAt = tail.getUint32(end + 16, true), dir = await file.slice(dirAt, dirAt + tail.getUint32(end + 12, true)).arrayBuffer();
  const v = new DataView(dir);
  let best = null;
  for (let i = 0, p = 0; i < count && p + 46 <= v.byteLength; i++) {
    const n = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(dir, p + 46, n));
    const f = { method: v.getUint16(p + 10, true), packed: v.getUint32(p + 20, true), size: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true) };
    if (/\.xml$/i.test(name) && !/cda/i.test(name) && (!best || f.size > best.size)) best = f;
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  if (!best) throw new Error('xml');
  const local = new DataView(await file.slice(best.at, best.at + 30).arrayBuffer()), from = best.at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
  const raw = file.slice(from, from + best.packed).stream();
  return { stream: best.method === 8 ? raw.pipeThrough(new DecompressionStream('deflate-raw')) : raw, size: best.size };
}

/** Skridt pr. dag. iPhone og Apple Watch tæller de samme skridt, så den kilde med flest skridt på dagen bruges. */
async function stepsFromHealth(file, progress = () => {}) {
  const { stream, size } = await openExport(file), reader = stream.getReader(), text = new TextDecoder(), days = new Map();
  const attr = (r, k) => { const m = r.match(new RegExp(`\\s${k}="([^"]*)"`)); return m ? m[1] : ''; };
  let rest = '', done = 0, health = false;
  const read = r => {
    if (!r.includes('"HKQuantityTypeIdentifierStepCount"')) return;
    const d = attr(r, 'startDate').slice(0, 10), n = Number(attr(r, 'value')), src = attr(r, 'sourceName');
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || !(n >= 0)) return;
    if (!days.has(d)) days.set(d, new Map());
    days.get(d).set(src, (days.get(d).get(src) || 0) + n);
  };
  for (;;) {
    const c = await reader.read();
    if (c.value) done += c.value.length;
    rest += c.done ? text.decode() : text.decode(c.value, { stream: true });
    if (!health && rest.includes('<HealthData')) health = true;
    const parts = rest.split('<Record ');
    rest = parts.pop();
    for (const p of parts) read(p);
    if (c.done) { read(rest); break; }
    // Andre typer data kan fylde meget mellem to skridtposter. Behold kun det, der kan være en ufærdig post.
    if (rest.length > 200000) rest = rest.slice(-20);
    progress(Math.min(99, Math.round(done / size * 100)));
  }
  if (!health) throw new Error('format');
  return Object.fromEntries([...days].map(([d, s]) => [d, Math.round(Math.max(...s.values()))]).filter(([, n]) => n <= 200000));
}
