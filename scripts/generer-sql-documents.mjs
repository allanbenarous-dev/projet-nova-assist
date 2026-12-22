// Génère supabase/migrations/06-documents.sql à partir des 8 documents métier
// de kit/Documents (RULE-13 : rien d'autre n'est indexé, ni l'autoévaluation,
// ni le document piège, ni les données clients).
//
// Usage : npm run docs:sql   puis exécuter 06-documents.sql dans Supabase.
// Le SQL produit est relançable : chaque document est mis à jour par son slug
// et ses passages sont remplacés.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const DOSSIER = "kit/Documents";
const SORTIE = "supabase/migrations/06-documents.sql";
const STATUTS = new Set(["en_vigueur", "archive"]);

function sqlTexte(valeur) {
  if (valeur === null || valeur === undefined) return "null";
  if (valeur.includes("$doc$")) throw new Error("Contenu incompatible avec le délimiteur $doc$");
  return `$doc$${valeur}$doc$`;
}

function analyser(fichier) {
  const brut = readFileSync(path.join(DOSSIER, fichier), "utf8").replace(/\r\n/g, "\n");
  const lignes = brut.split("\n");

  const titre = lignes.find((l) => l.startsWith("# "))?.slice(2).trim();
  const meta = (cle) =>
    lignes.find((l) => l.startsWith(`${cle} :`))?.split(":").slice(1).join(":").trim() ?? null;
  const version = meta("Version");
  const statut = meta("Statut");
  const applicable = meta("Applicable à partir du");

  if (!titre || !version || !STATUTS.has(statut)) {
    throw new Error(`${fichier} : en-tête incomplet (titre, version ou statut).`);
  }

  // Corps : tout ce qui suit les lignes d'en-tête.
  const corps = lignes
    .filter((l) => !l.startsWith("# ") && !/^(Version|Statut|Applicable à partir du|Propriétaire) :/.test(l))
    .join("\n")
    .trim();

  // Découpage : chaque section « ## » est un passage ; le texte hors section
  // est découpé par paragraphe.
  const passages = [];
  const blocs = corps.split(/\n(?=## )/);
  for (const bloc of blocs) {
    if (bloc.startsWith("## ")) {
      const [entete, ...reste] = bloc.split("\n");
      const contenu = reste.join("\n").trim();
      if (contenu) passages.push({ heading: entete.slice(3).trim(), content: contenu });
    } else {
      for (const paragraphe of bloc.split(/\n\s*\n/)) {
        const contenu = paragraphe.trim();
        if (contenu) passages.push({ heading: null, content: contenu });
      }
    }
  }

  return {
    slug: fichier.replace(/\.md$/, ""),
    title: titre,
    version,
    status: statut,
    applicable_from: /^\d{4}-\d{2}-\d{2}$/.test(applicable ?? "") ? applicable : null,
    storage_path: `${DOSSIER}/${fichier}`,
    sha256: createHash("sha256").update(brut).digest("hex"),
    passages,
  };
}

const documents = readdirSync(DOSSIER)
  .filter((f) => /^0[1-8]-.+\.md$/.test(f))
  .sort()
  .map(analyser);

if (documents.length !== 8) {
  throw new Error(`8 documents attendus dans ${DOSSIER}, ${documents.length} trouvés.`);
}

let sql = `-- =============================================================================
-- NOVA ASSIST — Migration 06 : contenu des 8 documents métier
-- -----------------------------------------------------------------------------
-- FICHIER GÉNÉRÉ par scripts/generer-sql-documents.mjs (npm run docs:sql) à
-- partir de kit/Documents. Ne pas modifier à la main : modifier le document,
-- régénérer, puis réexécuter.
--
-- Prérequis : 01-Schemas.sql et 05-recherche-documents.sql exécutées.
-- Relançable : chaque document est mis à jour par son slug, ses passages sont
-- remplacés. Une seule transaction : tout ou rien.
--
-- Écart assumé à AD-9 : le contenu est chargé par SQL, sans bucket Storage ;
-- storage_path indique le fichier source du kit.
-- =============================================================================

begin;
`;

for (const d of documents) {
  sql += `
-- ${d.slug} : ${d.title} · v${d.version} · ${d.status} · ${d.passages.length} passage(s)
insert into public.documents (slug, title, version, status, applicable_from, storage_path, content_sha256)
values (${sqlTexte(d.slug)}, ${sqlTexte(d.title)}, ${sqlTexte(d.version)}, ${sqlTexte(d.status)}, ${d.applicable_from ? `date '${d.applicable_from}'` : "null"}, ${sqlTexte(d.storage_path)}, '${d.sha256}')
on conflict (slug) do update set
  title = excluded.title, version = excluded.version, status = excluded.status,
  applicable_from = excluded.applicable_from, storage_path = excluded.storage_path,
  content_sha256 = excluded.content_sha256;

delete from public.document_chunks
where document_id = (select id from public.documents where slug = ${sqlTexte(d.slug)});

insert into public.document_chunks (document_id, chunk_index, heading, content)
select d.id, p.chunk_index, p.heading, p.content
from public.documents as d
cross join (values
${d.passages
  .map((p, i) => `  (${i}, ${sqlTexte(p.heading)}, ${sqlTexte(p.content)})`)
  .join(",\n")}
) as p (chunk_index, heading, content)
where d.slug = ${sqlTexte(d.slug)};
`;
}

sql += `
commit;

-- Vérification : documents et nombre de passages.
select d.title, d.version, d.status, count(c.id) as passages
from public.documents as d
left join public.document_chunks as c on c.document_id = d.id
group by d.title, d.version, d.status
order by d.title;
`;

writeFileSync(SORTIE, sql);
console.log(`${SORTIE} : ${documents.length} documents, ${documents.reduce((n, d) => n + d.passages.length, 0)} passages.`);
