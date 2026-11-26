#!/usr/bin/env node
// Documents of the showcase data (supabase/seed/showcase.sql): GHG reports,
// decarbonization plans, a participation agreement and a quote, as small
// fictitious PDFs, each in its producer's folder.
//
//   node scripts/showcase-documents.mjs build         renders them into supabase/seed/files/showcase/
//                                                     (macOS: Google Chrome)
//   node scripts/showcase-documents.mjs upload        puts them in Storage (safe to run again)
//   psql -f supabase/seed/showcase_documents.sql      then files them, as the organization's admin
//
//   node scripts/showcase-documents.mjs prune         lists the files left in Storage by deleted
//                                                     producers (their documents are gone)
//   node scripts/showcase-documents.mjs prune --yes   and removes them
//
// upload and prune need the project's secret key (Supabase dashboard → Project
// Settings → API Keys → secret key), read from SUPABASE_SECRET_KEY or from
// .env.seed.local (git-ignored). It is never printed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const filesDir = join(root, 'supabase/seed/files/showcase');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ORGANIZATION = 'Sollio AG';

// Rendering ------------------------------------------------------------------------------------------

const page = (title, subtitle, body, brand = 'Sollio AG · Service de décarbonation') => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
  @page { size: Letter; margin: 0; }
  body { margin: 0; font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; color: #17251b; font-size: 12.5px; }
  .band { background: linear-gradient(115deg, #1f3b27, #2f6b3a 60%, #7fa346); color: #fff; padding: 26px 40px 22px; }
  .brand { font-size: 12px; letter-spacing: 2px; text-transform: uppercase; opacity: .85; font-weight: 700; }
  h1 { margin: 8px 0 4px; font-size: 25px; } .sub { opacity: .9; font-size: 13.5px; }
  main { padding: 26px 40px 60px; } h2 { font-size: 15px; margin: 22px 0 8px; color: #2f6b3a; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; } th, td { text-align: left; padding: 7px 9px; border-bottom: 1px solid #e1e7df; }
  th { background: #f3f6f1; font-size: 11.5px; color: #4f5f53; } td.n, th.n { text-align: right; }
  .figures { display: flex; gap: 14px; margin-top: 10px; } .figure { flex: 1; border: 1px solid #e1e7df; border-radius: 10px; padding: 12px 14px; background: #f7f9f5; }
  .figure b { display: block; font-size: 22px; margin-top: 3px; } .note { color: #4f5f53; }
  .sign { margin-top: 34px; display: flex; gap: 40px; } .sign div { flex: 1; border-top: 1px solid #9aa69d; padding-top: 6px; color: #4f5f53; }
  footer { position: fixed; bottom: 18px; left: 40px; right: 40px; font-size: 10.5px; color: #9aa69d; border-top: 1px solid #e1e7df; padding-top: 6px; }
</style></head><body>
<div class="band"><div class="brand">${brand}</div><h1>${title}</h1><div class="sub">${subtitle}</div></div>
<main>${body}</main>
<footer>Document fictif généré pour la démonstration de la Plateforme Carbone — aucune donnée réelle.</footer>
</body></html>`;

const table = (headers, rows) =>
    `<table><tr>${headers.map((h) => `<th class="${h.startsWith('#') ? 'n' : ''}">${h.replace(/^#/, '')}</th>`).join('')}</tr>${rows
        .map((row) => `<tr>${row.map((cell, i) => `<td class="${headers[i].startsWith('#') ? 'n' : ''}">${cell}</td>`).join('')}</tr>`)
        .join('')}</table>`;
const figures = (items) => `<div class="figures">${items.map(([label, value]) => `<div class="figure">${label}<b>${value}</b></div>`).join('')}</div>`;

const ghgReport = ({ farm, producer, total, intensity, split, preliminary }) =>
    page(
        `Rapport des émissions de GES — 2026${preliminary ? ' (préliminaire)' : ''}`,
        `${farm} · ${producer} · bilan de référence du projet Lait carboneutre`,
        `${figures([['Émissions de la ferme', `${total} t CO₂e`], ['Intensité', `${intensity} kg CO₂e/kg lait`], ['Données recueillies', '2026']])}
         <h2>D’où viennent les émissions</h2>${table(['Source', '#Part'], split)}
         <h2>Méthode</h2><p class="note">Bilan de la ferme entière selon les Lignes directrices 2006 du GIEC, potentiels de réchauffement du 6e rapport (CH₄ 27, N₂O 273). Année de référence 2026, données recueillies en 2026.</p>
         ${preliminary ? '<p><b>Version préliminaire, à valider avec la ferme avant la remise.</b></p>' : ''}`,
    );

const plan = ({ farm, producer, rows }) =>
    page(
        'Plan de décarbonation 2027-2031',
        `${farm} · ${producer} · projet Lait carboneutre`,
        `<p>Les pratiques retenues avec la ferme, l’année prévue de mise en œuvre et la réduction annuelle estimée.</p>
         ${table(['Pratique', 'Année prévue', 'Durée', '#Réduction estimée'], rows)}
         <h2>Suivi</h2><p class="note">Chaque année : preuve d’adoption, vérification par un conseiller, bilan carbone. Incitatif à l’adoption : 1 500 $ par année vérifiée ; incitatif de performance : 8 500 $ à la fin, selon la réduction atteinte.</p>
         <div class="sign"><div>Le producteur</div><div>L’expert-conseil</div></div>`,
    );

const render = {
    'rapport-ges-2026-ferme-lachance.pdf': () =>
        ghgReport({ farm: 'Ferme Lachance', producer: 'Daniel Lachance', total: '1 791', intensity: '1,17', split: [['Fermentation entérique', '54 %'], ['Gestion du fumier', '22 %'], ['Sols et engrais', '16 %'], ['Énergie', '8 %']] }),
    'plan-decarbonation-ferme-lachance.pdf': () =>
        plan({ farm: 'Ferme Lachance', producer: 'Daniel Lachance', rows: [['A1 : Optimiser la ration', '2027', '5 ans', '50 t CO₂e/an (4 %)'], ['A3 : Améliorer la santé et le bien-être des animaux', '2028', '4 ans', '25 t CO₂e/an (2 %)']] }),
    'engagement-lait-carboneutre-lachance.pdf': () =>
        page('Engagement de participation', 'Projet Lait carboneutre 2027-2031 · Ferme Lachance · Daniel Lachance', `<p>Le producteur s’engage à mettre en œuvre les pratiques de son plan de décarbonation, à fournir chaque année les preuves d’adoption et à permettre la vérification par un conseiller.</p>
         <h2>Incitatifs</h2>${table(['Incitatif', 'Règle', '#Montant'], [['Adoption', 'Chaque année où au moins une pratique prévue est vérifiée', '1 500 $'], ['Performance', 'À la fin, selon la réduction réelle ÷ estimée', 'jusqu’à 8 500 $']])}
         <h2>Partenaires du projet</h2><p class="note">Laiterie Boréale (bailleur de fonds, transformateur) et Vérifications Agro-Carbone (vérification).</p>
         <div class="sign"><div>Daniel Lachance, producteur</div><div>Sollio AG, Service de décarbonation</div></div>`),
    'rapport-ges-2026-ferme-gendron-saint-hyacinthe.pdf': () =>
        ghgReport({ farm: 'Ferme Gendron, Saint-Hyacinthe', producer: 'Ferme Gendron et Fils inc.', total: '1 320', intensity: '1,05', split: [['Fermentation entérique', '52 %'], ['Gestion du fumier', '23 %'], ['Sols et engrais', '15 %'], ['Énergie', '10 %']] }),
    'plan-decarbonation-ferme-gendron-saint-hyacinthe.pdf': () =>
        plan({ farm: 'Ferme Gendron, Saint-Hyacinthe', producer: 'Ferme Gendron et Fils inc.', rows: [['A2 : Ajouter des lipides dans la ration (+A1)', '2027', '5 ans', '40 t CO₂e/an (3 %)'], ['A7 : Augmenter le nombre de traites', '2027', '5 ans', '30 t CO₂e/an (2 %)']] }),
    'soumission-robot-traite-gendron.pdf': () =>
        page('Soumission', 'Robot de traite · Ferme Gendron, Saint-Hyacinthe · valide 60 jours', `${table(['Article', '#Quantité', '#Prix', '#Total'], [['Robot de traite, une stalle', '1', '238 000,00 $', '238 000,00 $'], ['Installation et mise en service', '1', '18 500,00 $', '18 500,00 $'], ['Formation de l’équipe', '1', '2 500,00 $', '2 500,00 $']])}
         ${figures([['Total avant taxes', '259 000,00 $'], ['Mise en service prévue', 'mars 2027']])}<p class="note">Pratique A7 (augmenter le nombre de traites). Commande confirmée ; demande de subvention en attente.</p>`, 'Équipements laitiers · fournisseur fictif'),
    'rapport-ges-2026-ferme-gendron-saint-pie-preliminaire.pdf': () =>
        ghgReport({ farm: 'Ferme Gendron, Saint-Pie', producer: 'Ferme Gendron et Fils inc.', total: '730', intensity: '1,24', preliminary: true, split: [['Fermentation entérique', '50 %'], ['Gestion du fumier', '25 %'], ['Sols et engrais', '16 %'], ['Énergie', '9 %']] }),
};

// Whose folder each file goes in (producers.reference). What they are filed as is in
// supabase/seed/showcase_documents.sql.
const OWNERS = {
    'rapport-ges-2026-ferme-lachance.pdf': '2026-001',
    'plan-decarbonation-ferme-lachance.pdf': '2026-001',
    'engagement-lait-carboneutre-lachance.pdf': '2026-001',
    'rapport-ges-2026-ferme-gendron-saint-hyacinthe.pdf': '2026-002',
    'plan-decarbonation-ferme-gendron-saint-hyacinthe.pdf': '2026-002',
    'soumission-robot-traite-gendron.pdf': '2026-002',
    'rapport-ges-2026-ferme-gendron-saint-pie-preliminaire.pdf': '2026-002',
};

const build = () => {
    mkdirSync(filesDir, { recursive: true });
    const work = mkdtempSync(join(tmpdir(), 'showcase-docs-'));
    try {
        for (const [file, html] of Object.entries(render)) {
            const source = join(work, `${file}.html`);
            writeFileSync(source, html());
            execFileSync(chrome, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${join(filesDir, file)}`, `file://${source}`], { stdio: 'ignore' });
        }
    } finally {
        rmSync(work, { recursive: true, force: true });
    }
    console.log(`${Object.keys(render).length} showcase documents rendered into supabase/seed/files/showcase/`);
};

// Storage --------------------------------------------------------------------------------------------

const readEnv = (file) =>
    existsSync(file)
        ? Object.fromEntries(
              readFileSync(file, 'utf8')
                  .split('\n')
                  .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/))
                  .filter(Boolean)
                  .map((match) => [match[1], match[2].replace(/^['"]|['"]$/g, '')]),
          )
        : {};

const connect = async () => {
    const env = { ...readEnv(join(root, '.env.local')), ...readEnv(join(root, '.env.seed.local')), ...process.env };
    const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
    const key = env.SUPABASE_SECRET_KEY;
    if (!url || !key) {
        console.error('Set SUPABASE_SECRET_KEY (dashboard → Project Settings → API Keys → secret key), e.g. in .env.seed.local:\n  SUPABASE_SECRET_KEY=sb_secret_...');
        process.exit(1);
    }
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
};

const must = ({ data, error }, what) => {
    if (error) throw new Error(`${what}: ${error.message}`);
    return data;
};

const organizationOf = async (db) => must(await db.from('organizations').select('id').eq('name', ORGANIZATION).single(), 'organization').id;

/** Every file under `prefix`, however deep (Storage lists one level at a time; folders have no id). */
const listAll = async (db, prefix) => {
    const files = [];
    for (let offset = 0; ; offset += 1000) {
        const entries = must(await db.storage.from('private').list(prefix, { limit: 1000, offset }), `list ${prefix}`);
        for (const entry of entries) {
            const path = `${prefix}/${entry.name}`;
            if (entry.id) files.push(path);
            else files.push(...(await listAll(db, path)));
        }
        if (entries.length < 1000) return files;
    }
};

/** A stable folder name per producer and file, so a second upload finds the first one. */
const documentId = (organization, producer, file) => {
    const hex = createHash('sha1').update(`showcase/${organization}/${producer}/${file}`).digest('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16)}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
};

const upload = async () => {
    const db = await connect();
    const organization = await organizationOf(db);
    let added = 0;
    for (const [file, reference] of Object.entries(OWNERS)) {
        const producer = must(await db.from('producers').select('id').eq('organization_id', organization).eq('reference', reference).single(), `producer ${reference}`);
        const path = `${organization}/producers/${producer.id}/${documentId(organization, producer.id, file)}/${file}`;
        const { error } = await db.storage.from('private').upload(path, readFileSync(join(filesDir, file)), { contentType: 'application/pdf', upsert: false });
        if (error && /exists|duplicate/i.test(error.message)) {
            console.log(`already there: ${file}`);
            continue;
        }
        if (error) throw new Error(`upload ${file}: ${error.message}`);
        added += 1;
        console.log(`uploaded: ${file}`);
    }
    console.log(`${added} file(s) uploaded. Now file them: psql -f supabase/seed/showcase_documents.sql`);
};

const prune = async (confirmed) => {
    const db = await connect();
    const organization = await organizationOf(db);
    const producers = new Set(must(await db.from('producers').select('id').eq('organization_id', organization), 'producers').map((row) => row.id));
    if (producers.size === 0) {
        console.error('This organization has no producers: nothing is removed (wrong project?).');
        process.exit(1);
    }
    const folders = must(await db.storage.from('private').list(`${organization}/producers`, { limit: 1000 }), 'producer folders');
    const orphans = [];
    for (const folder of folders) {
        if (folder.id || producers.has(folder.name)) continue;
        orphans.push(...(await listAll(db, `${organization}/producers/${folder.name}`)));
    }
    if (orphans.length === 0) {
        console.log('No file left by a deleted producer.');
        return;
    }
    for (const path of orphans) console.log(`${confirmed ? 'removing' : 'would remove'}: ${path}`);
    if (!confirmed) {
        console.log(`${orphans.length} file(s). Run again with --yes to remove them.`);
        return;
    }
    for (let i = 0; i < orphans.length; i += 100) must(await db.storage.from('private').remove(orphans.slice(i, i + 100)), 'remove');
    console.log(`${orphans.length} file(s) removed.`);
};

const command = process.argv[2];
if (command === 'build') build();
else if (command === 'upload') await upload();
else if (command === 'prune') await prune(process.argv.includes('--yes'));
else {
    console.error('usage: node scripts/showcase-documents.mjs build|upload|prune [--yes]');
    process.exit(1);
}
