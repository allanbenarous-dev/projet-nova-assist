-- =============================================================================
-- NOVA ASSIST — Migration 15 : supervision de l'agent (espace administrateur)
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 14 exécutées (dont 04-traces.sql et
-- 12-administration.sql : is_admin()).
--
-- Contenu :
--   1. admin_supervision() : indicateurs des dernières 24 heures, pour la page
--      /admin/supervision. Administrateurs uniquement : tout autre appelant
--      reçoit ADMIN_REQUIRED et aucune donnée.
--   2. Index sur created_at pour compter vite conversations et messages.
--
-- Confidentialité (RULE-18) : la fonction ne renvoie QUE des nombres, des noms
-- d'outils, des codes d'erreur, des durées et des identifiants techniques.
-- Elle ne lit jamais messages.content, messages.tool_payload ni
-- conversations.title : aucun texte écrit par un client ne peut en sortir.
--
-- Signaux lus dans public.traces (écrits par app/api/chat/route.ts) :
--   - appels d'outils          : event = 'tool_call', par outcome
--   - messages limités         : event = 'chat_request', error_code = 'RATE_LIMITED'
--   - refus de l'agent         : event = 'model_call', outcome = 'refused'
--     (AGENT_REFUSAL : refus poli détecté par formulation ;
--      MODEL_REFUSAL : refus de sécurité du modèle)
-- Ces deux derniers signaux n'existent qu'à partir du déploiement du code qui
-- les écrit : les échanges antérieurs ne sont pas comptés.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Ne modifie aucune donnée.
-- =============================================================================

begin;

-- =============================================================================
-- 1. admin_supervision()
-- =============================================================================

create or replace function public.admin_supervision()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_fin    timestamptz := now();
  v_debut  timestamptz := now() - interval '24 hours';
begin
  if not public.is_admin() then
    raise exception using errcode = 'P0001', message = 'ADMIN_REQUIRED';
  end if;

  return jsonb_build_object(
    'debut', v_debut,
    'fin',   v_fin,

    'conversations', (
      select count(*) from public.conversations as c
      where c.created_at > v_debut
    ),

    -- Nombres seulement : ni contenu, ni charge utile d'outil.
    'messages', (
      select jsonb_build_object(
        'total',     count(*),
        'client',    count(*) filter (where m.role = 'user'),
        'assistant', count(*) filter (where m.role = 'assistant')
      )
      from public.messages as m
      where m.created_at > v_debut
    ),

    -- Appels d'outils par issue (ok, error, refused, timeout).
    'appels_outils', (
      select coalesce(jsonb_object_agg(x.issue, x.nombre), '{}'::jsonb)
      from (
        select coalesce(t.outcome, 'inconnue') as issue, count(*) as nombre
        from public.traces as t
        where t.event = 'tool_call' and t.created_at > v_debut
        group by 1
      ) as x
    ),

    -- Outils en échec : un élément par outil, avec ses codes d'erreur.
    'outils_en_echec', (
      select coalesce(jsonb_agg(to_jsonb(o) order by o.echecs desc, o.outil), '[]'::jsonb)
      from (
        select e.outil,
               sum(e.nombre)::integer as echecs,
               max(e.dernier)         as dernier_echec,
               jsonb_object_agg(e.code, e.nombre) as codes
        from (
          select coalesce(t.tool_name, 'inconnu')   as outil,
                 coalesce(t.error_code, 'SANS_CODE') as code,
                 count(*)                            as nombre,
                 max(t.created_at)                   as dernier
          from public.traces as t
          where t.event = 'tool_call'
            and t.outcome is distinct from 'ok'
            and t.created_at > v_debut
          group by 1, 2
        ) as e
        group by e.outil
      ) as o
    ),

    'messages_limites', (
      select count(*) from public.traces as t
      where t.event = 'chat_request'
        and t.error_code = 'RATE_LIMITED'
        and t.created_at > v_debut
    ),

    'refus_agent', (
      select jsonb_build_object(
        'total',    count(*),
        'politesse', count(*) filter (where t.error_code = 'AGENT_REFUSAL'),
        'securite',  count(*) filter (where t.error_code = 'MODEL_REFUSAL')
      )
      from public.traces as t
      where t.event = 'model_call'
        and t.outcome = 'refused'
        and t.created_at > v_debut
    ),

    -- 10 derniers appels d'outils en échec, toutes périodes confondues.
    -- Le client est désigné par son numéro de fiche (CLI-…), jamais par son
    -- nom ni par ce qu'il a écrit.
    'derniers_echecs', (
      select coalesce(jsonb_agg(to_jsonb(d) order by d.horodatage desc, d.id desc), '[]'::jsonb)
      from (
        select t.id, t.created_at as horodatage, t.tool_name as outil, t.outcome as issue,
               t.error_code as code, t.duration_ms as duree_ms, t.correlation_id,
               ca.client_id
        from public.traces as t
        left join public.client_accounts as ca on ca.user_id = t.user_id
        where t.event = 'tool_call'
          and t.outcome is distinct from 'ok'
        order by t.created_at desc, t.id desc
        limit 10
      ) as d
    )
  );
end;
$$;

comment on function public.admin_supervision() is
  'Indicateurs de l''agent sur 24 h (nombres, outils, codes d''erreur ; jamais de contenu de message). ADMIN_REQUIRED si l''appelant n''est pas dans admins.';

revoke all on function public.admin_supervision() from public, anon;
grant execute on function public.admin_supervision() to authenticated;

-- =============================================================================
-- 2. Index pour les comptages sur 24 heures
-- =============================================================================
-- traces : traces_created_at_idx existe déjà (01-Schemas.sql).

create index if not exists conversations_created_at_idx on public.conversations (created_at);
create index if not exists messages_created_at_idx      on public.messages (created_at);
create index if not exists traces_event_created_at_idx  on public.traces (event, created_at);

commit;

-- =============================================================================
-- 3. Vérification
-- =============================================================================
-- Dans l'éditeur SQL, l'appelant n'est pas un administrateur connecté :
-- l'appel direct doit échouer avec ADMIN_REQUIRED (attendu : erreur).
--   select public.admin_supervision();
--
-- La fonction existe, n'est pas ouverte à anon (attendu : true, false, true).
select exists (select 1 from pg_proc where proname = 'admin_supervision')        as fonction_presente,
       has_function_privilege('anon', 'public.admin_supervision()', 'execute')   as anon_peut_appeler,
       has_function_privilege('authenticated', 'public.admin_supervision()', 'execute') as authenticated_peut_appeler;
