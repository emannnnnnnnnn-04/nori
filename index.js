const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore } = require('@whiskeysockets/【entity-baileys¦canonical_name=Baileys】');
const pino = require('pino');
const config = require('./config');
const { handleCommand } = require('./lib/handler');

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('./session');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:'silent'})) },
    browser: ['Jolly Bot','Chrome','1.0']
  });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'close') {
      const r = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Putus, reconnect:', r);
      if (r) start();
    }
    if (connection === 'open') console.log('JOLLY BOT ONLINE - Owner:', config.ownerDisplay);
    // AUTO PAIRING BUAT RAILWAY
    if (!state.creds.registered) {
      try {
        const code = await sock.requestPairingCode('62888905114841');
        console.log('=== PAIRING CODE LU: ' + code + ' ===');
        console.log('Masukin kode ini ke WA 088905114841 > Linked Devices');
      } catch(e){ console.log('Gagal pairing:', e.message) }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue;
      try { await handleCommand(sock, m, config); } catch(e){ console.error(e); }
    }
  });

  sock.ev.on('group-participants.update', async (u) => {
    if (!config.welcome) return;
    try {
      const meta = await sock.groupMetadata(u.id);
      for (const p of u.participants) {
        const text = u.action === 'add' ? `Halo @${p.split('@')[0]} selamat datang di ${meta.subject}! Ketik !menu` : `Bye @${p.split('@')[0]}`;
        await sock.sendMessage(u.id, { text, mentions: [p] });
      }
    } catch {}
  });
}
start();
