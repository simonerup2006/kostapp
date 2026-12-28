'use strict';
// Loggen er offentlig: skriv aldrig koden, adressen eller fejlens fulde indhold ud.
const webpush = require('web-push');
const TARGET = 15 * 60 + 45; // minutter efter midnat, dansk tid

/** Minutter der skal ventes. Null, hvis dette er det forkerte af de to tidspunkter, eller det er for sent. */
function wait(cron, now = new Date()) {
  if (!cron) return 0;
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, +p.value]));
  const local = part.hour * 60 + part.minute, offset = (local - now.getUTCHours() * 60 - now.getUTCMinutes() + 1440) % 1440;
  if (+cron.split(' ')[1] !== (offset === 120 ? 13 : 14)) return null;
  const left = TARGET - local;
  return left < -180 ? null : Math.min(45, Math.max(0, left));
}

async function main() {
  const minutes = wait(process.env.CRON);
  if (minutes === null) return console.log('Ikke nu.');
  if (!process.env.MADDAG_KODE) throw new Error('Hemmeligheden MADDAG_KODE mangler.');
  let code;
  try { code = JSON.parse(Buffer.from(process.env.MADDAG_KODE.trim(), 'base64').toString()); } catch { throw new Error('MADDAG_KODE kan ikke læses. Kopiér koden fra appen igen.'); }
  console.log(`Venter ${minutes} minutter.`);
  await new Promise(ok => setTimeout(ok, minutes * 60000));
  const text = process.env.CRON ? { title: 'Madlavning kl. 16 👨‍🍳', body: 'Tryk for at se, hvad du skal lave.' } : { title: 'Det virker 🎉', body: 'Kostapp kan nu sende dig beskeder, når du skal lave mad.' };
  try {
    await webpush.sendNotification(code.sub, JSON.stringify(text), { TTL: 4 * 3600, urgency: 'high', vapidDetails: { subject: 'https://simonerup2006.github.io/kostapp/', publicKey: code.pub, privateKey: code.priv } });
  } catch (e) {
    throw new Error([404, 410].includes(e.statusCode) ? 'Telefonen tager ikke længere imod. Slå notifikationer til igen i appen, og gem den nye kode.' : `Beskeden blev ikke sendt (${e.statusCode || e.code || 'ukendt fejl'}).`);
  }
  console.log('Beskeden er sendt.');
}
module.exports = { wait };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
