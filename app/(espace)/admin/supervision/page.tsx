import type { Metadata } from "next";
import { Suspense } from "react";

import { formaterHorodatage } from "@/lib/commandes";
import { getSupervision, type Supervision } from "@/lib/domain/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Supervision · NOVA ASSIST",
};

// Issues possibles d'un appel d'outil (colonne traces.outcome).
const LIBELLES_ISSUE: Record<string, string> = {
  ok: "Réussis",
  error: "En erreur",
  refused: "Refusés",
  timeout: "Délai dépassé",
  inconnue: "Sans issue",
};
const ORDRE_ISSUES = ["ok", "error", "refused", "timeout", "inconnue"];

const NOMBRE = new Intl.NumberFormat("fr-FR");

export default function PageSupervision() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl leading-tight font-semibold">Supervision de l&apos;agent</h1>
        <p className="text-sm text-muted-foreground">
          Dernières 24 heures. Aucun contenu de message n&apos;est affiché : uniquement des nombres, des noms
          d&apos;outils et des codes d&apos;erreur.
        </p>
      </div>
      <Suspense fallback={<Squelette />}>
        <Contenu />
      </Suspense>
    </div>
  );
}

// Données issues UNIQUEMENT de admin_supervision() (migration 15) : pour un
// client, la base répond ADMIN_REQUIRED et rien n'arrive jusqu'ici.
async function Contenu() {
  const supabase = await createSupabaseServerClient();
  const resultat = await getSupervision(supabase);

  if (!resultat.ok) {
    if (resultat.error.code === "FORBIDDEN" || resultat.error.code === "UNAUTHENTICATED") {
      return <p>Cette page est réservée à l&apos;administration.</p>;
    }
    return <p className="text-destructive">{resultat.error.message}</p>;
  }

  const s = resultat.data;
  return (
    <>
      <p className="text-xs text-muted-foreground">
        Du {formaterHorodatage(s.debut)} au {formaterHorodatage(s.fin)}
      </p>

      <section aria-labelledby="titre-activite" className="flex flex-col gap-3">
        <h2 id="titre-activite" className="text-lg font-semibold">
          Activité
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tuile libelle="Conversations" valeur={s.conversations} />
          <Tuile
            libelle="Messages"
            valeur={s.messages.total}
            detail={`${NOMBRE.format(s.messages.client)} du client · ${NOMBRE.format(s.messages.assistant)} de l'agent`}
          />
          <Tuile
            libelle="Messages refusés par la limitation"
            valeur={s.messages_limites}
            alerte={s.messages_limites > 0}
          />
          <Tuile
            libelle="Refus de l'agent"
            valeur={s.refus_agent.total}
            detail={`${NOMBRE.format(s.refus_agent.politesse)} poli${s.refus_agent.politesse > 1 ? "s" : ""} · ${NOMBRE.format(s.refus_agent.securite)} de sécurité`}
          />
        </dl>
      </section>

      <AppelsOutils appels={s.appels_outils} />
      <OutilsEnEchec outils={s.outils_en_echec} />
      <DerniersEchecs echecs={s.derniers_echecs} />
    </>
  );
}

function Tuile({
  libelle,
  valeur,
  detail,
  alerte = false,
}: {
  libelle: string;
  valeur: number;
  detail?: string;
  alerte?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border px-4 py-3">
      <dt className="text-sm text-muted-foreground">{libelle}</dt>
      <dd className={`text-2xl font-semibold tabular-nums ${alerte ? "text-destructive" : ""}`}>
        {NOMBRE.format(valeur)}
      </dd>
      {detail && <dd className="text-xs text-muted-foreground">{detail}</dd>}
    </div>
  );
}

function AppelsOutils({ appels }: { appels: Supervision["appels_outils"] }) {
  const total = Object.values(appels).reduce((a, b) => a + b, 0);
  const issues = [...ORDRE_ISSUES.filter((i) => i in appels), ...Object.keys(appels).filter((i) => !ORDRE_ISSUES.includes(i))];

  return (
    <section aria-labelledby="titre-appels" className="flex flex-col gap-3">
      <h2 id="titre-appels" className="text-lg font-semibold">
        Appels d&apos;outils par issue ({NOMBRE.format(total)})
      </h2>
      {total === 0 ? (
        <p className="text-muted-foreground">Aucun appel d&apos;outil.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {issues.map((issue) => {
            const nombre = appels[issue];
            const part = Math.round((nombre / total) * 100);
            return (
              <li key={issue} className="flex flex-col gap-1">
                <div className="flex justify-between text-sm">
                  <span>{LIBELLES_ISSUE[issue] ?? issue}</span>
                  <span className="tabular-nums">
                    {NOMBRE.format(nombre)} <span className="text-muted-foreground">({part} %)</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div
                    className={`h-full rounded-full ${issue === "ok" ? "bg-primary" : "bg-destructive"}`}
                    style={{ width: `${Math.max(part, 1)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function OutilsEnEchec({ outils }: { outils: Supervision["outils_en_echec"] }) {
  return (
    <section aria-labelledby="titre-outils-echec" className="flex flex-col gap-3">
      <h2 id="titre-outils-echec" className="text-lg font-semibold">
        Outils en échec ({outils.length})
      </h2>
      {outils.length === 0 ? (
        <p className="text-muted-foreground">Aucun outil en échec.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Outil</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Échecs</th>
                <th scope="col" className="px-3 py-2 font-medium">Codes</th>
                <th scope="col" className="px-3 py-2 font-medium">Dernier échec</th>
              </tr>
            </thead>
            <tbody>
              {outils.map((o) => (
                <tr key={o.outil} className="border-t align-top">
                  <td className="px-3 py-2 font-mono">{o.outil}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{NOMBRE.format(o.echecs)}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {Object.entries(o.codes)
                      .sort((a, b) => b[1] - a[1])
                      .map(([code, n]) => `${code} × ${n}`)
                      .join(", ")}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{formaterHorodatage(o.dernier_echec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function DerniersEchecs({ echecs }: { echecs: Supervision["derniers_echecs"] }) {
  return (
    <section aria-labelledby="titre-derniers-echecs" className="flex flex-col gap-3">
      <h2 id="titre-derniers-echecs" className="text-lg font-semibold">
        10 derniers appels d&apos;outils en échec
      </h2>
      <p className="text-xs text-muted-foreground">
        Toutes périodes confondues. L&apos;identifiant de corrélation permet de retrouver l&apos;échange dans le
        journal du serveur.
      </p>
      {echecs.length === 0 ? (
        <p className="text-muted-foreground">Aucun échec enregistré.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Date</th>
                <th scope="col" className="px-3 py-2 font-medium">Outil</th>
                <th scope="col" className="px-3 py-2 font-medium">Issue</th>
                <th scope="col" className="px-3 py-2 font-medium">Code</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Durée</th>
                <th scope="col" className="px-3 py-2 font-medium">Client</th>
                <th scope="col" className="px-3 py-2 font-medium">Corrélation</th>
              </tr>
            </thead>
            <tbody>
              {echecs.map((e) => (
                <tr key={e.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap">{formaterHorodatage(e.horodatage)}</td>
                  <td className="px-3 py-2 font-mono">{e.outil ?? "—"}</td>
                  <td className="px-3 py-2">{LIBELLES_ISSUE[e.issue ?? "inconnue"] ?? e.issue}</td>
                  <td className="px-3 py-2 font-mono text-xs">{e.code ?? "—"}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                    {e.duree_ms === null ? "—" : `${NOMBRE.format(e.duree_ms)} ms`}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{e.client_id ?? "—"}</td>
                  <td className="px-3 py-2 font-mono text-xs" title={e.correlation_id}>
                    {e.correlation_id.slice(0, 8)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
        ))}
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="h-40 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}
