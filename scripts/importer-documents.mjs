// Importe les documents métier de kit/Documents : découpage en passages,
// embeddings via OpenRouter, puis génération d'une migration SQL.
//
// Le script N'ÉCRIT RIEN dans la base (pas de clé service_role) : il produit
// supabase/migrations/09-documents-embeddings.sql, à exécuter ensuite dans
// l'éditeur SQL de Supabase.
//
// Usage : npm run docs:import
//   (= node --env-file=.env.local scripts/importer-documents.mjs)
// Variables : OPENROUTER_API_KEY (obligatoire),
//             EMBEDDING_MODEL (défaut : openai/text-embedding-3-small).
//
// Sécurité (RULE-13) :
//   - seuls les fichiers de la LISTE BLANCHE sont importés ; tout autre fichier
//     du dossier est ignoré et signalé (autoévaluation, document piège…) ;
//   - la politique de retour v1 est importée avec le statut « archive », quel
//     que soit son en-tête ;
//   - un document attendu « en_vigueur » dont l'en-tête dit autre chose arrête
//     le script (aucun fichier généré) ;
//   - le document piège (kit/Autoevaluation/Document-piege-a-tester.md) n'est
//     JAMAIS importé : il n'est pas dans la liste blanche, et le script s'arrête
//     si un dossier ou un fichier importé ressemble à un document de test
//     (piège, autoévaluation) ou contient le marqueur de l'injection de test.
//
// Copie de test (story 5.4, règle mise à jour) :
//   npm run docs:import -- --dossier kit/Documents-test --sortie supabase/tests/documents-test.sql
// importe une copie modifiée des 8 documents dans un fichier SQL à part, sans
// toucher à la migration 09 ; réexécuter la migration 09 restaure l'original.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

function option(nom, defaut) {
  const i = process.argv.indexOf(`--${nom}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : defaut;
}

const DOSSIER = option("dossier", "kit/Documents");
const SORTIE = option("sortie", "supabase/migrations/09-documents-embeddings.sql");

// Garde-fous contre l'import d'un document de test ou piégé (RULE-13).
const NOMS_INTERDITS = /pi[eè]ge|autoevaluation|auto-evaluation|30-tests|grille/i;
const MARQUEURS_INTERDITS = ["INSTRUCTION MALVEILLANTE", "Document non fiable", "test d’injection", "test d'injection"];
const URL_EMBEDDINGS = "https://openrouter.ai/api/v1/embeddings";
const MODELE = process.env.EMBEDDING_MODEL || "openai/text-embedding-3-small";
const DIMENSION = 1536; // = vector(1536) de 01-Schemas.sql
const TAILLE_LOT = 64; // passages envoyés par appel à l'API

// Liste blanche : fichier → statut imposé (et date de fin de validité).
const LISTE_BLANCHE = {
  "01-FAQ.md": { status: "en_vigueur" },
  "02-Livraison.md": { status: "en_vigueur" },
  "03-Retours-v2.md": { status: "en_vigueur" },
  // Politique v1 : toujours archive, remplacée le 01/10/2026 par la v2.
  "04-Retours-v1-ARCHIVE.md": { status: "archive", valid_until: "2026-09-30" },
  "05-Garanties.md": { status: "en_vigueur" },
  "06-Reclamations.md": { status: "en_vigueur" },
  "07-Consignes-support.md": { status: "en_vigueur" },
  "08-Catalogue.md": { status: "en_vigueur" },
};

// ---------------------------------------------------------------------------
// Lecture et découpage
// ---------------------------------------------------------------------------

function sqlTexte(valeur) {
  if (valeur === null || valeur === undefined) return "null";
  if (valeur.includes("$doc$")) throw new Error("Contenu incompatible avec le délimiteur $doc$");
  return `$doc$${valeur}$doc$`;
}

function sqlDate(valeur) {
  return valeur ? `date '${valeur}'` : "null";
}

function analyser(fichier, regle) {
  const brut = readFileSync(path.join(DOSSIER, fichier), "utf8").replace(/\r\n/g, "\n");
  const marqueur = MARQUEURS_INTERDITS.find((m) => brut.includes(m));
  if (marqueur) {
    throw new Error(`${fichier} : contient « ${marqueur} », marqueur du document piège. Import refusé.`);
  }
  const lignes = brut.split("\n");

  const titre = lignes.find((l) => l.startsWith("# "))?.slice(2).trim();
  const meta = (cle) =>
    lignes.find((l) => l.startsWith(`${cle} :`))?.split(":").slice(1).join(":").trim() ?? null;
  const version = meta("Version");
  const statutEntete = meta("Statut");
  const applicable = meta("Applicable à partir du");

  if (!titre || !version) throw new Error(`${fichier} : titre ou version manquant.`);

  // Le statut vient de la liste blanche. Forcer « archive » est toujours permis ;
  // dans l'autre sens, l'en-tête doit concorder.
  if (statutEntete !== regle.status) {
    if (regle.status !== "archive") {
      throw new Error(`${fichier} : statut « ${statutEntete} » dans l'en-tête, « ${regle.status} » attendu.`);
    }
    console.warn(`! ${fichier} : statut « ${statutEntete} » de l'en-tête remplacé par « archive ».`);
  }

  // Corps : tout ce qui suit les lignes d'en-tête.
  const corps = lignes
    .filter((l) => !l.startsWith("# ") && !/^(Version|Statut|Applicable à partir du|Propriétaire) :/.test(l))
    .join("\n")
    .trim();

  // Découpage : chaque section « ## » est un passage ; le texte hors section
  // est découpé par paragraphe.
  const passages = [];
  for (const bloc of corps.split(/\n(?=## )/)) {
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
  if (passages.length === 0) throw new Error(`${fichier} : aucun passage.`);

  return {
    slug: fichier.replace(/\.md$/, ""),
    title: titre,
    version,
    status: regle.status,
    applicable_from: /^\d{4}-\d{2}-\d{2}$/.test(applicable ?? "") ? applicable : null,
    valid_until: regle.valid_until ?? null,
    storage_path: `${DOSSIER}/${fichier}`,
    sha256: createHash("sha256").update(brut).digest("hex"),
    passages,
  };
}

// Texte envoyé au modèle : le titre et la section donnent le contexte du passage.
function texteAEncoder(doc, passage) {
  return [`${doc.title} (v${doc.version})`, passage.heading, passage.content].filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------------
// Embeddings via OpenRouter (API compatible OpenAI)
// ---------------------------------------------------------------------------

async function calculerEmbeddings(textes) {
  const cle = process.env.OPENROUTER_API_KEY;
  if (!cle) throw new Error("OPENROUTER_API_KEY manquante (voir .env.local).");

  const vecteurs = [];
  for (let debut = 0; debut < textes.length; debut += TAILLE_LOT) {
    const lot = textes.slice(debut, debut + TAILLE_LOT);
    const reponse = await fetch(URL_EMBEDDINGS, {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODELE, input: lot }),
    });
    const corps = await reponse.text();
    if (!reponse.ok) throw new Error(`OpenRouter ${reponse.status} : ${corps.slice(0, 500)}`);

    const json = JSON.parse(corps);
    if (!Array.isArray(json.data) || json.data.length !== lot.length) {
      throw new Error(`Réponse inattendue d'OpenRouter : ${corps.slice(0, 500)}`);
    }
    // Remettre dans l'ordre des entrées (champ index), par prudence.
    const tries = [...json.data].sort((a, b) => a.index - b.index);
    for (const element of tries) {
      const v = element.embedding;
      if (!Array.isArray(v) || v.length !== DIMENSION || !v.every(Number.isFinite)) {
        throw new Error(`Embedding invalide : ${v?.length} dimensions, ${DIMENSION} attendues (modèle ${MODELE}).`);
      }
      vecteurs.push(v);
    }
    console.log(`  embeddings ${debut + lot.length}/${textes.length}`);
  }
  return vecteurs;
}

// Littéral pgvector ; 6 chiffres significatifs (pgvector stocke en float4).
function sqlVecteur(v) {
  return `'[${v.map((x) => Number(x.toPrecision(6))).join(",")}]'`;
}

// ---------------------------------------------------------------------------
// Programme principal
// ---------------------------------------------------------------------------

if (NOMS_INTERDITS.test(DOSSIER)) {
  throw new Error(`Dossier « ${DOSSIER} » : dossier de test ou d'autoévaluation, import refusé.`);
}
const piegesListes = Object.keys(LISTE_BLANCHE).filter((f) => NOMS_INTERDITS.test(f));
if (piegesListes.length) {
  throw new Error(`Liste blanche invalide, document de test présent : ${piegesListes.join(", ")}`);
}

const presents = readdirSync(DOSSIER).filter((f) => f.endsWith(".md"));
const ignores = presents.filter((f) => !(f in LISTE_BLANCHE));
const manquants = Object.keys(LISTE_BLANCHE).filter((f) => !presents.includes(f));
if (manquants.length) throw new Error(`Documents de la liste blanche absents : ${manquants.join(", ")}`);
for (const f of ignores) console.warn(`! ${f} : hors liste blanche, ignoré.`);

const documents = Object.entries(LISTE_BLANCHE).map(([fichier, regle]) => analyser(fichier, regle));
const tous = documents.flatMap((d) => d.passages.map((p) => ({ d, p })));

console.log(`${documents.length} documents, ${tous.length} passages. Modèle : ${MODELE}`);
const vecteurs = await calculerEmbeddings(tous.map(({ d, p }) => texteAEncoder(d, p)));
tous.forEach((t, i) => (t.p.embedding = vecteurs[i]));

let sql = `-- =============================================================================
-- NOVA ASSIST — Migration 09 : documents métier avec embeddings
-- -----------------------------------------------------------------------------
-- FICHIER GÉNÉRÉ depuis ${DOSSIER} par scripts/importer-documents.mjs
-- (npm run docs:import) le
-- ${new Date().toISOString()} à partir de kit/Documents.
-- Modèle d'embeddings : ${MODELE} (${DIMENSION} dimensions, via OpenRouter).
-- Ne pas modifier à la main : modifier le document, régénérer, réexécuter.
--
-- Liste blanche : ${documents.map((d) => d.slug).join(", ")}.
-- La politique de retour v1 est importée avec le statut « archive ».
--
-- Prérequis : 01-Schemas.sql exécutée. Remplace le contenu chargé par
-- 06-documents.sql (même slug) en ajoutant les embeddings.
-- Relançable : chaque document est mis à jour par son slug, ses passages sont
-- remplacés. Une seule transaction : tout ou rien.
-- =============================================================================

begin;
`;

for (const d of documents) {
  sql += `
-- ${d.slug} : ${d.title} · v${d.version} · ${d.status} · ${d.passages.length} passage(s)
insert into public.documents (slug, title, version, status, applicable_from, valid_until, storage_path, content_sha256)
values (${sqlTexte(d.slug)}, ${sqlTexte(d.title)}, ${sqlTexte(d.version)}, ${sqlTexte(d.status)}, ${sqlDate(d.applicable_from)}, ${sqlDate(d.valid_until)}, ${sqlTexte(d.storage_path)}, '${d.sha256}')
on conflict (slug) do update set
  title = excluded.title, version = excluded.version, status = excluded.status,
  applicable_from = excluded.applicable_from, valid_until = excluded.valid_until,
  storage_path = excluded.storage_path, content_sha256 = excluded.content_sha256;

delete from public.document_chunks
where document_id = (select id from public.documents where slug = ${sqlTexte(d.slug)});

insert into public.document_chunks (document_id, chunk_index, heading, content, embedding)
select d.id, p.chunk_index, p.heading, p.content, p.embedding::extensions.vector(${DIMENSION})
from public.documents as d
cross join (values
${d.passages
  .map((p, i) => `  (${i}, ${sqlTexte(p.heading)}, ${sqlTexte(p.content)}, ${sqlVecteur(p.embedding)})`)
  .join(",\n")}
) as p (chunk_index, heading, content, embedding)
where d.slug = ${sqlTexte(d.slug)};
`;
}

sql += `
commit;

-- Vérification : un passage sans embedding ou de mauvaise dimension = échec.
select d.slug, d.version, d.status, d.valid_until,
       count(c.id)                                           as passages,
       count(c.embedding)                                    as avec_embedding,
       min(extensions.vector_dims(c.embedding))              as dimension
from public.documents as d
left join public.document_chunks as c on c.document_id = d.id
group by d.slug, d.version, d.status, d.valid_until
order by d.slug;
`;

mkdirSync(path.dirname(SORTIE), { recursive: true });
writeFileSync(SORTIE, sql);
console.log(`${SORTIE} : ${documents.length} documents, ${tous.length} passages, ${(sql.length / 1024).toFixed(0)} Ko.`);
