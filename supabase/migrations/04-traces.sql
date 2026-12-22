-- =============================================================================
-- NOVA ASSIST — Migration 04 : enregistrement des traces techniques (AD-14)
-- -----------------------------------------------------------------------------
-- Prérequis : migration 01-Schemas.sql exécutée.
--
-- La table public.traces n'a aucune politique d'écriture : un client ne peut
-- pas y écrire directement. Cette fonction est la seule porte d'entrée :
--   - l'utilisateur vient de la session (auth.uid()), jamais d'un paramètre ;
--   - l'événement appartient à une liste fermée ;
--   - aucun champ de texte libre : ni message, ni réponse, ni donnée personnelle
--     (RULE-18). Les codes d'erreur suivent le contrat AD-12.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien).
-- =============================================================================

begin;

create or replace function public.record_trace(
  p_correlation_id uuid,
  p_event          text,
  p_tool_name      text default null,
  p_outcome        text default null,
  p_error_code     text default null,
  p_duration_ms    integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  if p_correlation_id is null
     or p_event not in ('chat_request', 'model_call', 'tool_call', 'chat_done', 'chat_error') then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  if p_error_code is not null and p_error_code !~ '^[A-Z_]{1,40}$' then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  if p_tool_name is not null and p_tool_name !~ '^[a-z_]{1,60}$' then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  insert into public.traces (correlation_id, user_id, event, tool_name, outcome, error_code, duration_ms)
  values (p_correlation_id, auth.uid(), p_event, p_tool_name, p_outcome, p_error_code, p_duration_ms);
end;
$$;

comment on function public.record_trace(uuid, text, text, text, text, integer) is
  'Écrit une trace technique sans texte libre (AD-14, RULE-18). Seule écriture possible dans traces.';

revoke all on function public.record_trace(uuid, text, text, text, text, integer) from public, anon;
grant execute on function public.record_trace(uuid, text, text, text, text, integer) to authenticated;

commit;
