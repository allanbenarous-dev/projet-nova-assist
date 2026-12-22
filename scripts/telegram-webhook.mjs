// Enregistre le webhook du bot Telegram (sans n8n) : npm run telegram:webhook
//
// Lit dans l'environnement (.env.local en local) :
//   TELEGRAM_BOT_TOKEN       jeton du bot — JAMAIS affiché par ce script
//   TELEGRAM_WEBHOOK_SECRET  renvoyé par Telegram dans X-Telegram-Bot-Api-Secret-Token
//   NEXT_PUBLIC_SITE_URL     adresse publique HTTPS du site (ou 1er argument)
//
// Exemple : npm run telegram:webhook -- https://nova-assist.example.com
// Pour retirer le webhook : npm run telegram:webhook -- --supprimer

const jeton = process.env.TELEGRAM_BOT_TOKEN ?? "";
const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
const argument = process.argv[2];

if (!jeton) {
  console.error("TELEGRAM_BOT_TOKEN absent de l'environnement.");
  process.exit(1);
}

async function appeler(methode, corps = {}) {
  let reponse;
  try {
    reponse = await fetch(`https://api.telegram.org/bot${jeton}/${methode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });
  } catch {
    // L'erreur brute pourrait contenir l'adresse, donc le jeton : jamais affichée.
    throw new Error(`${methode} : réseau indisponible`);
  }
  const json = await reponse.json().catch(() => ({}));
  if (!json.ok) {
    throw new Error(`${methode} : ${json.description ?? `HTTP ${reponse.status}`}`);
  }
  return json.result;
}

try {
  if (argument === "--supprimer") {
    await appeler("deleteWebhook", { drop_pending_updates: true });
    console.log("Webhook supprimé.");
    process.exit(0);
  }

  if (!/^[A-Za-z0-9_-]{32,256}$/.test(secret)) {
    console.error("TELEGRAM_WEBHOOK_SECRET doit compter 32 à 256 caractères parmi A-Z a-z 0-9 _ -.");
    process.exit(1);
  }
  const site = (argument || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
  if (!/^https:\/\//.test(site)) {
    console.error("Adresse du site manquante ou non HTTPS (NEXT_PUBLIC_SITE_URL ou 1er argument).");
    process.exit(1);
  }

  const moi = await appeler("getMe");
  await appeler("setWebhook", {
    url: `${site}/api/telegram`,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
    max_connections: 10,
  });
  await appeler("setMyCommands", {
    commands: [
      { command: "aide", description: "Ce que l'assistant peut faire" },
      { command: "lier", description: "Lier ce chat à votre compte (code de Mon espace)" },
      { command: "delier", description: "Retirer le lien avec votre compte" },
    ],
  });
  const info = await appeler("getWebhookInfo");
  console.log(`Bot : @${moi.username}  (à mettre dans TELEGRAM_BOT_USERNAME)`);
  console.log(`Webhook : ${info.url}`);
  console.log(`En attente : ${info.pending_update_count}`);
  if (info.last_error_message) console.log(`Dernière erreur : ${info.last_error_message}`);
} catch (e) {
  console.error(e instanceof Error ? e.message : "Échec.");
  process.exit(1);
}
