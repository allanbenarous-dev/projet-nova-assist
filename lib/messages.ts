import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

// Messages signés par le serveur (audit I1, migration 14).
//
// Un client connecté peut insérer des lignes dans public.messages avec sa
// propre session : la base ne distingue pas le serveur Next.js du navigateur,
// puisque les deux utilisent la clé publiable et le jeton de l'utilisateur.
// Le serveur signe donc chaque message qu'il écrit (HMAC-SHA256, clé
// MESSAGE_SIGNING_KEY, jamais envoyée à la base ni au navigateur), puis ne
// garde, à la relecture, que les messages dont la signature est valide.
// Un faux message « assistant » inséré par un client n'est ni affiché, ni
// renvoyé au modèle comme historique.
//
// Champs signés : conversation, rôle, texte, outil, échange (correlation_id),
// sources affichées et identifiants de carte. Copier un message signé dans une
// autre conversation, ou en changer les sources, invalide la signature.

const VERSION = "v1";
const LONGUEUR_CLE_MIN = 32;

export type RoleMessage = "user" | "assistant" | "tool";

export type MessageAEcrire = {
  conversation_id: string;
  role: RoleMessage;
  content: string;
  tool_name?: string | null;
  tool_payload?: Record<string, unknown> | null;
  sources?: unknown;
  correlation_id?: string | null;
};

export type MessageRelu = MessageAEcrire & { signature?: string | null; legacy?: boolean | null };

function cle(): string | null {
  const valeur = process.env.MESSAGE_SIGNING_KEY;
  return valeur && valeur.length >= LONGUEUR_CLE_MIN ? valeur : null;
}

// À vérifier en tête de chaque route qui écrit des messages : sans clé, la
// route répond « indisponible » au lieu d'écrire des messages non signés.
export function signatureConfiguree(): boolean {
  return cle() !== null;
}

function texteOuNull(valeur: unknown): string | null {
  return typeof valeur === "string" ? valeur : null;
}

function sourcesCanoniques(sources: unknown): unknown {
  if (!Array.isArray(sources)) return null;
  return sources.map((s) => {
    const o = (s ?? {}) as Record<string, unknown>;
    return [o.chunk_id ?? null, o.title ?? null, o.version ?? null, o.status ?? null];
  });
}

// Forme stable, identique à l'écriture et après un aller-retour par jsonb
// (qui ne conserve pas l'ordre des clés) : on ne signe que des tableaux.
function canonique(m: MessageAEcrire): string {
  return JSON.stringify([
    VERSION,
    m.conversation_id.toLowerCase(),
    m.role,
    m.content,
    m.tool_name ?? null,
    m.correlation_id ? m.correlation_id.toLowerCase() : null,
    sourcesCanoniques(m.sources),
    texteOuNull(m.tool_payload?.preview_id),
    texteOuNull(m.tool_payload?.proposal_id),
  ]);
}

function calculer(m: MessageAEcrire, secret: string): string {
  return `${VERSION}.${createHmac("sha256", secret).update(canonique(m), "utf8").digest("hex")}`;
}

// Ajoute la signature à un message avant son insertion.
export function signerMessage<T extends MessageAEcrire>(m: T): T & { signature: string } {
  const secret = cle();
  if (!secret) {
    throw new Error("MESSAGE_SIGNING_KEY_ABSENTE");
  }
  return { ...m, signature: calculer(m, secret) };
}

// Vrai si le message a été écrit par le serveur (signature valide), ou s'il
// est antérieur à la migration 14 (legacy, marqueur que le client ne peut pas poser).
export function messageFiable(m: MessageRelu): boolean {
  if (m.legacy === true) return true;
  const secret = cle();
  if (!secret || typeof m.signature !== "string") return false;
  const attendu = Buffer.from(calculer(m, secret), "utf8");
  const recu = Buffer.from(m.signature, "utf8");
  return attendu.length === recu.length && timingSafeEqual(attendu, recu);
}
