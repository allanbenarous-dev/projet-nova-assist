import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

type EvenementTrace = "chat_request" | "model_call" | "tool_call" | "chat_done" | "chat_error";

// Écrit une trace via record_trace (migration 04) avec la session du client.
// Aucun texte libre (RULE-18). Une trace qui échoue ne bloque jamais l'échange.
export async function tracer(
  supabase: SupabaseClient,
  correlationId: string,
  event: EvenementTrace,
  details: { toolName?: string; outcome?: "ok" | "error" | "refused"; errorCode?: string; durationMs?: number } = {},
) {
  try {
    await supabase.rpc("record_trace", {
      p_correlation_id: correlationId,
      p_event: event,
      p_tool_name: details.toolName ?? null,
      p_outcome: details.outcome ?? null,
      p_error_code: details.errorCode ?? null,
      p_duration_ms: details.durationMs ?? null,
    });
  } catch {
    // Ignoré volontairement.
  }
}
