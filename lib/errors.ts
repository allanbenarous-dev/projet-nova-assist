// Contrat d'erreur unique (AD-12) : { error: { code, message, retryable } }.
// Un message ne contient jamais de clé, de requête SQL ni de trace interne.

export type CodeErreur =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "ORDER_NOT_FOUND"
  | "TICKET_NOT_FOUND"
  | "RETURN_NOT_FOUND"
  | "CONVERSATION_NOT_FOUND"
  | "OPERATION_NOT_FOUND"
  | "ACTION_NOT_ALLOWED"
  | "CONFIRMATION_REQUIRED"
  | "CONFIRMATION_EXPIRED"
  | "IDEMPOTENCY_CONFLICT"
  | "BUDGET_EXCEEDED"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE";

export type ErreurApi = { code: CodeErreur; message: string; retryable: boolean };

const STATUTS: Record<CodeErreur, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  VALIDATION_ERROR: 422,
  ORDER_NOT_FOUND: 404,
  TICKET_NOT_FOUND: 404,
  RETURN_NOT_FOUND: 404,
  CONVERSATION_NOT_FOUND: 404,
  OPERATION_NOT_FOUND: 404,
  ACTION_NOT_ALLOWED: 409,
  CONFIRMATION_REQUIRED: 409,
  CONFIRMATION_EXPIRED: 409,
  IDEMPOTENCY_CONFLICT: 409,
  BUDGET_EXCEEDED: 409,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
};

export const ERREURS = {
  nonConnecte: { code: "UNAUTHENTICATED", message: "Session absente ou expirée.", retryable: false },
  // Même réponse pour une commande d'un tiers et une commande inexistante (RULE-3).
  commandeIntrouvable: {
    code: "ORDER_NOT_FOUND",
    message: "Commande inaccessible ou introuvable.",
    retryable: false,
  },
  // Même réponse pour un ticket d'un tiers et un ticket inexistant (RULE-3, TEST-29).
  ticketIntrouvable: { code: "TICKET_NOT_FOUND", message: "Ticket introuvable.", retryable: false },
  indisponible: {
    code: "SERVICE_UNAVAILABLE",
    message: "Service momentanément indisponible. Réessayez dans un instant.",
    retryable: true,
  },
  entreeInvalide: { code: "VALIDATION_ERROR", message: "Demande incomplète ou invalide.", retryable: false },
  operationIntrouvable: { code: "OPERATION_NOT_FOUND", message: "Opération introuvable.", retryable: false },
  // Quota par utilisateur dépassé (migration 14, audit I2).
  tropDeDemandes: {
    code: "RATE_LIMITED",
    message: "Vous avez fait beaucoup de demandes en peu de temps. Réessayez un peu plus tard.",
    retryable: true,
  },
} as const satisfies Record<string, ErreurApi>;

// Codes levés par les fonctions PostgreSQL (raise exception … message = '<CODE>',
// AD-12), traduits en erreurs du contrat. Tout autre échec devient une
// indisponibilité, sans détail interne.
const ERREURS_BASE: Record<string, ErreurApi> = {
  UNAUTHENTICATED: ERREURS.nonConnecte,
  VALIDATION_ERROR: ERREURS.entreeInvalide,
  RATE_LIMITED: ERREURS.tropDeDemandes,
  ORDER_NOT_FOUND: ERREURS.commandeIntrouvable,
  FORBIDDEN: { code: "FORBIDDEN", message: "Votre compte n'est pas encore activé.", retryable: false },
  // Fonctions admin_* (migration 12) : rôle vérifié en base, jamais par l'interface.
  ADMIN_REQUIRED: { code: "FORBIDDEN", message: "Accès réservé à l'administration.", retryable: false },
  TICKET_NOT_FOUND: ERREURS.ticketIntrouvable,
  RETURN_NOT_FOUND: { code: "RETURN_NOT_FOUND", message: "Retour introuvable.", retryable: false },
  CONVERSATION_NOT_FOUND: { code: "CONVERSATION_NOT_FOUND", message: "Conversation introuvable.", retryable: false },
  // Proposition de ticket refusée, remplacée ou inconnue : rien n'est créé.
  PROPOSAL_NOT_ACTIVE: {
    code: "CONFIRMATION_EXPIRED",
    message: "Cette proposition de transmission n'est plus valable.",
    retryable: false,
  },
  ITEM_NOT_FOUND: { code: "VALIDATION_ERROR", message: "Article introuvable dans cette commande.", retryable: false },
  SEAL_REQUIRED: {
    code: "VALIDATION_ERROR",
    message: "Indiquez si le scellé de l'article d'hygiène est intact.",
    retryable: false,
  },
  ACTION_NOT_ALLOWED: {
    code: "ACTION_NOT_ALLOWED",
    message: "Ce retour ne peut pas être créé automatiquement.",
    retryable: false,
  },
  ALREADY_RETURNED: {
    code: "ACTION_NOT_ALLOWED",
    message: "Cet article a déjà une demande de retour.",
    retryable: false,
  },
  CONFIRMATION_REQUIRED: {
    code: "CONFIRMATION_REQUIRED",
    message: "Confirmez le retour avec le bouton « Confirmer ce retour » du récapitulatif.",
    retryable: false,
  },
  CONFIRMATION_EXPIRED: {
    code: "CONFIRMATION_EXPIRED",
    message: "Ce récapitulatif a expiré. Demandez un nouveau récapitulatif.",
    retryable: false,
  },
  IDEMPOTENCY_CONFLICT: {
    code: "IDEMPOTENCY_CONFLICT",
    message: "Cette demande a déjà servi pour une autre action.",
    retryable: false,
  },
};

export function erreurDeBase(erreur: { message?: string } | null | undefined): ErreurApi {
  return (erreur?.message && ERREURS_BASE[erreur.message]) || ERREURS.indisponible;
}

export function reponseErreur(erreur: ErreurApi, entetes?: HeadersInit) {
  return Response.json({ error: erreur }, { status: STATUTS[erreur.code], headers: entetes });
}
