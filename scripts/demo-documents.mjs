#!/usr/bin/env node
// Demo documents for the demo data (supabase/seed/demo_program.sql): GHG
// reports, decarbonization plans, proofs, invoices… as small fictitious PDFs
// and two illustrations, each tied to its producer, farm or practice.
//
//   node scripts/demo-documents.mjs build    renders the files into supabase/seed/files/
//                                            (macOS: Google Chrome and sips)
//   node scripts/demo-documents.mjs upload   puts them in Storage and files them
//
// Uploading needs the project's secret key (Supabase dashboard → Project
// Settings → API Keys → secret key), read from SUPABASE_SECRET_KEY or from
// .env.seed.local (git-ignored). It is never printed. Safe to run again:
// a document already filed under the same title is skipped.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const filesDir = join(root, 'supabase/seed/files');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// What to file where. `practice` is the catalogue code of the farm's practice.
const DOCUMENTS = [
    { file: 'rapport-ges-2026-ferme-test.pdf', producer: 'DEMO-13', farm: 'Ferme Test', category: 'ghg_report', date: '2026-11-15', title: 'Rapport GES 2026 — Ferme Test', description: 'Bilan de référence du projet Lait carboneutre : 1 791 t CO₂e, 1,17 kg CO₂e/kg de lait.' },
    { file: 'plan-decarbonation-ferme-test.pdf', producer: 'DEMO-13', farm: 'Ferme Test', category: 'decarbonization_plan', date: '2026-11-20', title: 'Plan de décarbonation 2027-2031 — Ferme Test', description: 'Pratiques retenues : A1 (2027) et A3 (2028).' },
    { file: 'engagement-ferme-test.pdf', producer: 'DEMO-13', category: 'contract', date: '2026-10-01', title: 'Engagement de participation — Lait carboneutre 2027-2031', description: 'Signé à l’inscription au projet.' },
    { file: 'analyse-ration-ferme-test.pdf', producer: 'DEMO-13', farm: 'Ferme Test', practice: 'A1', category: 'lab_analysis', date: '2026-10-28', title: 'Analyse de ration de départ — A1', description: 'Point de départ avant l’optimisation de la ration.' },
    { file: 'rapport-ges-2026-ferme-tremblay.pdf', producer: 'DEMO-01', farm: 'Ferme Tremblay', category: 'ghg_report', date: '2026-10-30', title: 'Rapport GES 2026 — Ferme Tremblay', description: 'Référence du projet Lait carboneutre : 952 t CO₂e.' },
    { file: 'plan-decarbonation-ferme-tremblay.pdf', producer: 'DEMO-01', farm: 'Ferme Tremblay', category: 'decarbonization_plan', date: '2026-11-05', title: 'Plan de décarbonation 2027-2031 — Ferme Tremblay', description: 'A2 lipides, A7 traites, A8 Bovaer.' },
    { file: 'soumission-bovaer-ferme-tremblay.pdf', producer: 'DEMO-01', farm: 'Ferme Tremblay', practice: 'A8', category: 'invoice', date: '2026-11-12', title: 'Soumission — Bovaer (3-NOP)', description: 'En attente de la réponse du Fonds Terre & Climat.' },
    { file: 'bilan-projet-pilote-tremblay.pdf', producer: 'DEMO-01', category: 'report', date: '2026-01-20', title: 'Bilan du projet pilote 2024-2025', description: 'Résultats du premier essai du programme.' },
    { file: 'photo-robot-traite.jpg', producer: 'DEMO-01', farm: 'Ferme Tremblay', category: 'photo', date: '2026-09-12', title: 'Robot de traite (illustration)', description: 'Image d’illustration des données fictives.' },
    { file: 'rapport-ges-2026-coop-du-lac-preliminaire.pdf', producer: 'DEMO-05', farm: 'Coop du Lac, Roberval', category: 'ghg_report', date: '2026-11-18', title: 'Rapport GES 2026 — version préliminaire', description: 'À valider : le rapport est encore « en attente ».' },
    { file: 'analyse-sol-coop-du-lac.pdf', producer: 'DEMO-05', farm: 'Coop du Lac, Roberval', practice: 'C1', category: 'lab_analysis', date: '2026-09-30', title: 'Analyse de sol 2026 — champs 4, 7 et 12', description: 'Avant l’implantation des cultures de couverture.' },
    { file: 'photo-champ-couverture.jpg', producer: 'DEMO-05', farm: 'Coop du Lac, Roberval', practice: 'C1', category: 'photo', date: '2026-10-08', title: 'Champ 7 après la récolte (illustration)', description: 'Image d’illustration des données fictives.' },
    { file: 'rapport-ges-2026-elevages-bouchard.pdf', producer: 'DEMO-03', farm: 'Élevages Bouchard, engraissement', category: 'ghg_report', date: '2026-10-15', title: 'Rapport GES 2026 — Élevages Bouchard', description: 'Ferme porcine : 3 120 t CO₂e.' },
    { file: 'registre-vidanges-fosse-2026.pdf', producer: 'DEMO-03', farm: 'Élevages Bouchard, engraissement', practice: 'V6', category: 'report', date: '2026-11-01', title: 'Registre des vidanges de la fosse 2026', description: 'Deux vidanges par an avant le projet.' },
    { file: 'preuve-a1-2024-chevrerie-fortin.pdf', producer: 'DEMO-11', farm: 'Chèvrerie Fortin', practice: 'A1', category: 'proof', date: '2024-12-10', title: 'Preuve d’adoption 2024 — ration (A1)', description: 'Analyse de ration et relevés de production.' },
    { file: 'preuve-a1-2025-chevrerie-fortin.pdf', producer: 'DEMO-11', farm: 'Chèvrerie Fortin', practice: 'A1', category: 'proof', date: '2025-12-15', title: 'Preuve d’adoption 2025 — ration (A1)', description: 'Vérifiée par Vérifications Agro-Carbone.' },
    { file: 'rapport-ges-2025-chevrerie-fortin.pdf', producer: 'DEMO-11', farm: 'Chèvrerie Fortin', category: 'ghg_report', date: '2026-01-30', title: 'Rapport GES 2025 — Chèvrerie Fortin', description: 'Dernier bilan du projet pilote : 381 t CO₂e.' },
];

// Rendering ------------------------------------------------------------------------------------------

const page = (title, subtitle, body) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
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
<div class="band"><div class="brand">Sollio AG · Service de décarbonation</div><h1>${title}</h1><div class="sub">${subtitle}</div></div>
<main>${body}</main>
<footer>Document fictif généré pour la démonstration de la Plateforme Carbone — aucune donnée réelle.</footer>
</body></html>`;

const table = (headers, rows) =>
    `<table><tr>${headers.map((h) => `<th class="${h.startsWith('#') ? 'n' : ''}">${h.replace(/^#/, '')}</th>`).join('')}</tr>${rows
        .map((row) => `<tr>${row.map((cell, i) => `<td class="${headers[i].startsWith('#') ? 'n' : ''}">${cell}</td>`).join('')}</tr>`)
        .join('')}</table>`;
const figures = (items) => `<div class="figures">${items.map(([label, value]) => `<div class="figure">${label}<b>${value}</b></div>`).join('')}</div>`;

const ghgReport = ({ farm, producer, year, collection, total, intensity, split, preliminary }) =>
    page(
        `Rapport des émissions de GES — ${year}${preliminary ? ' (préliminaire)' : ''}`,
        `${farm} · ${producer}`,
        `${figures([['Émissions de la ferme', `${total} t CO₂e`], ['Intensité', intensity ? `${intensity} kg CO₂e/kg de lait` : 'sans objet'], ['Données recueillies', collection]])}
         <h2>D’où viennent les émissions</h2>${table(['Source', '#Part'], split)}
         <h2>Méthode</h2><p class="note">Bilan de la ferme entière selon les Lignes directrices 2006 du GIEC (niveau 1), potentiels de réchauffement du 6e rapport (CH₄ 27, N₂O 273). Année ${year}, données recueillies en ${collection}.</p>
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
    'rapport-ges-2026-ferme-test.pdf': () => ghgReport({ farm: 'Ferme Test', producer: 'Daniel', year: 2026, collection: 2026, total: '1 791', intensity: '1,17', split: [['Fermentation entérique', '54 %'], ['Gestion du fumier', '22 %'], ['Sols et engrais', '16 %'], ['Énergie', '8 %']] }),
    'plan-decarbonation-ferme-test.pdf': () => plan({ farm: 'Ferme Test', producer: 'Daniel', rows: [['A1 : Optimiser la ration', '2027', '5 ans', '50 t CO₂e/an (4 %)'], ['A3 : Améliorer la santé et le bien-être des animaux', '2028', '4 ans', '25 t CO₂e/an (2 %)']] }),
    'engagement-ferme-test.pdf': () =>
        page('Engagement de participation', 'Projet Lait carboneutre 2027-2031 · Ferme Test · Daniel', `<p>Le producteur s’engage à mettre en œuvre les pratiques de son plan de décarbonation, à fournir chaque année les preuves d’adoption et à permettre la vérification par un conseiller.</p>
         <h2>Incitatifs</h2>${table(['Incitatif', 'Règle', '#Montant'], [['Adoption', 'Chaque année où au moins une pratique prévue est vérifiée', '1 500 $'], ['Performance', 'À la fin, selon la réduction réelle ÷ estimée', 'jusqu’à 8 500 $']])}
         <h2>Partenaires du projet</h2><p class="note">Laiterie Boréale (bailleur de fonds), Vérifications Agro-Carbone (vérification), Fonds Terre & Climat (bailleur de fonds).</p>
         <div class="sign"><div>Daniel, producteur</div><div>Sollio AG, Service de décarbonation</div></div>`),
    'analyse-ration-ferme-test.pdf': () =>
        page('Analyse de ration', 'Ferme Test · troupeau en lactation · octobre 2026', `${table(['Élément', '#Mesuré', '#Visé'], [['Fourrages (% MS de la ration)', '52 %', '58 %'], ['Protéine brute', '17,8 %', '16,5 %'], ['Amidon', '27 %', '24 %'], ['Gras de la ration', '3,1 %', '3,4 %']])}
         <h2>Recommandation</h2><p class="note">Plus de fourrages de première coupe et des concentrés ajustés : point de départ de la pratique A1 (Optimiser la ration).</p>`),
    'rapport-ges-2026-ferme-tremblay.pdf': () => ghgReport({ farm: 'Ferme Tremblay', producer: 'Ferme laitière Tremblay inc.', year: 2026, collection: 2026, total: '952', intensity: '0,99', split: [['Fermentation entérique', '51 %'], ['Gestion du fumier', '24 %'], ['Sols et engrais', '15 %'], ['Énergie', '10 %']] }),
    'plan-decarbonation-ferme-tremblay.pdf': () => plan({ farm: 'Ferme Tremblay', producer: 'Ferme laitière Tremblay inc.', rows: [['A2 : Ajouter des lipides dans la ration (+A1)', '2027', '5 ans', '40 t CO₂e/an (3,5 %)'], ['A7 : Augmenter le nombre de traites', '2027', '5 ans', '30 t CO₂e/an (2,5 %)'], ['A8 : Ajouter le Bovaer (3-NOP) à la ration', '2028', '4 ans', '90 t CO₂e/an (8 %)']] }),
    'soumission-bovaer-ferme-tremblay.pdf': () =>
        page('Soumission', 'Additif Bovaer (3-NOP) · Ferme Tremblay · valide 60 jours', `${table(['Article', '#Quantité', '#Prix', '#Total'], [['Bovaer 10, sac de 25 kg', '24', '412,00 $', '9 888,00 $'], ['Livraison et mise en place', '1', '350,00 $', '350,00 $']])}
         ${figures([['Total avant taxes', '10 238,00 $'], ['Durée couverte', '12 mois, 124 vaches']])}<p class="note">Coût élevé : en attente d’une subvention avant la commande.</p>`),
    'bilan-projet-pilote-tremblay.pdf': () =>
        page('Bilan du projet pilote 2024-2025', 'Ferme Tremblay et Chèvrerie Fortin', `${table(['Ferme', 'Pratique', '#Estimé', '#Réel', '#Atteinte'], [['Ferme Tremblay', 'A4 : premier vêlage à 24 mois', '40 t', '40 t', '100 %'], ['Chèvrerie Fortin', 'A1 : ration optimisée', '24 t', '28 t', '117 %']])}
         <h2>Conclusion</h2><p class="note">Le pilote confirme la méthode de suivi (preuve + vérification) retenue pour le projet Lait carboneutre.</p>`),
    'rapport-ges-2026-coop-du-lac-preliminaire.pdf': () => ghgReport({ farm: 'Coop du Lac, Roberval', producer: 'Coopérative agricole du Lac', year: 2026, collection: 2026, total: '2 380', intensity: '1,21', preliminary: true, split: [['Fermentation entérique', '49 %'], ['Gestion du fumier', '20 %'], ['Sols et engrais', '23 %'], ['Énergie', '8 %']] }),
    'analyse-sol-coop-du-lac.pdf': () =>
        page('Analyse de sol 2026', 'Coop du Lac, Roberval · champs 4, 7 et 12', `${table(['Champ', '#pH', '#Matière organique', '#P (kg/ha)', '#K (kg/ha)'], [['Champ 4', '6,4', '3,8 %', '112', '186'], ['Champ 7', '6,1', '3,2 %', '96', '154'], ['Champ 12', '6,7', '4,1 %', '128', '201']])}
         <p class="note">Base de comparaison avant les cultures de couverture (pratique C1, 38,5 ha).</p>`),
    'rapport-ges-2026-elevages-bouchard.pdf': () => ghgReport({ farm: 'Élevages Bouchard, engraissement', producer: 'Les Élevages Bouchard SENC', year: 2026, collection: 2026, total: '3 120', intensity: null, split: [['Gestion du lisier', '61 %'], ['Fermentation entérique', '9 %'], ['Sols et engrais', '18 %'], ['Énergie', '12 %']] }),
    'registre-vidanges-fosse-2026.pdf': () =>
        page('Registre des vidanges de la fosse', 'Élevages Bouchard, engraissement · 2026', `${table(['Date', 'Volume vidangé', 'Destination'], [['2026-05-12', '1 850 m³', 'Épandage, champs du rang de la Montagne'], ['2026-10-03', '2 100 m³', 'Épandage post-récolte']])}
         <p class="note">Deux vidanges par an. La pratique V6 vise des vidanges plus fréquentes dès 2027, surtout avant les chaleurs.</p>`),
    'preuve-a1-2024-chevrerie-fortin.pdf': () =>
        page('Preuve d’adoption — 2024', 'A1 : Optimiser la ration · Chèvrerie Fortin · projet pilote', `${table(['Pièce', 'Reçue'], [['Analyse de ration (mars 2024)', 'oui'], ['Relevés de production 2024', 'oui'], ['Visite de vérification (novembre 2024)', 'oui']])}
         ${figures([['Réduction observée 2024', '13 t CO₂e'], ['Part du bilan de référence', '3,2 %']])}<div class="sign"><div>La productrice</div><div>Le vérificateur</div></div>`),
    'preuve-a1-2025-chevrerie-fortin.pdf': () =>
        page('Preuve d’adoption — 2025', 'A1 : Optimiser la ration · Chèvrerie Fortin · projet pilote', `${table(['Pièce', 'Reçue'], [['Analyse de ration (février 2025)', 'oui'], ['Relevés de production 2025', 'oui'], ['Visite de vérification (décembre 2025)', 'oui']])}
         ${figures([['Réduction observée 2025', '15 t CO₂e'], ['Part du bilan de référence', '3,7 %']])}<div class="sign"><div>La productrice</div><div>Vérifications Agro-Carbone</div></div>`),
    'rapport-ges-2025-chevrerie-fortin.pdf': () => ghgReport({ farm: 'Chèvrerie Fortin', producer: 'Nathalie Fortin', year: 2025, collection: 2026, total: '381', intensity: '1,31', split: [['Fermentation entérique', '47 %'], ['Gestion du fumier', '25 %'], ['Sols et engrais', '17 %'], ['Énergie', '11 %']] }),
};

const illustration = (title, sky, ground, motif) => `<!doctype html><html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground[0]}"/><stop offset="1" stop-color="${ground[1]}"/></linearGradient></defs>
  <rect width="1600" height="1000" fill="url(#s)"/><circle cx="1290" cy="190" r="90" fill="#fff6d8" opacity=".9"/>
  <path d="M0 640 C 300 560, 600 690, 900 610 S 1400 560, 1600 620 V1000 H0Z" fill="url(#g)"/>
  ${motif}
  <rect x="40" y="900" width="560" height="60" rx="12" fill="rgba(0,0,0,.35)"/><text x="64" y="940" font-family="Helvetica, Arial" font-size="28" fill="#fff">${title} · illustration fictive</text>
</svg></body></html>`;

const images = {
    'photo-robot-traite.jpg': illustration('Robot de traite', ['#9cc5e8', '#dfeef8'], ['#7fa346', '#4f7a2a'], `
      <rect x="430" y="380" width="740" height="330" fill="#b8652a"/><path d="M400 390 L800 210 L1200 390Z" fill="#8a4a1e"/>
      <rect x="720" y="520" width="160" height="190" fill="#f3e3cf"/><circle cx="560" cy="520" r="44" fill="#f3e3cf"/><circle cx="1040" cy="520" r="44" fill="#f3e3cf"/>`),
    'photo-champ-couverture.jpg': illustration('Champ après la récolte', ['#f4c98a', '#fbe9c9'], ['#6f8f2f', '#3f5f1a'], Array.from({ length: 14 }, (_, i) =>
        `<path d="M${60 + i * 110} 1000 L${700 + i * 20} 620" stroke="#9cbf4a" stroke-width="18" opacity=".55"/>`).join('')),
};

const build = () => {
    mkdirSync(filesDir, { recursive: true });
    const work = mkdtempSync(join(tmpdir(), 'demo-docs-'));
    try {
        for (const [file, html] of Object.entries(render)) {
            const source = join(work, `${file}.html`);
            writeFileSync(source, html());
            execFileSync(chrome, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${join(filesDir, file)}`, `file://${source}`], { stdio: 'ignore' });
        }
        for (const [file, html] of Object.entries(images)) {
            const source = join(work, `${file}.html`);
            writeFileSync(source, html);
            const png = join(work, `${file}.png`);
            execFileSync(chrome, ['--headless', '--disable-gpu', '--hide-scrollbars', '--window-size=1600,1000', `--screenshot=${png}`, `file://${source}`], { stdio: 'ignore' });
            execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', join(filesDir, file)], { stdio: 'ignore' });
            execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '75', '-Z', '320', png, '--out', join(filesDir, file.replace('.jpg', '.thumb.jpg'))], { stdio: 'ignore' });
        }
    } finally {
        rmSync(work, { recursive: true, force: true });
    }
    console.log(`${DOCUMENTS.length} demo documents rendered into supabase/seed/files/`);
};

// Uploading ------------------------------------------------------------------------------------------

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

const upload = async () => {
    const env = { ...readEnv(join(root, '.env.local')), ...readEnv(join(root, '.env.seed.local')), ...process.env };
    const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
    const key = env.SUPABASE_SECRET_KEY;
    if (!url || !key) {
        console.error('Set SUPABASE_SECRET_KEY (dashboard → Project Settings → API Keys → secret key), e.g. in .env.seed.local:\n  SUPABASE_SECRET_KEY=sb_secret_...');
        process.exit(1);
    }
    const { createClient } = await import('@supabase/supabase-js');
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const must = ({ data, error }, what) => {
        if (error) throw new Error(`${what}: ${error.message}`);
        return data;
    };

    const organization = must(await db.from('organizations').select('id').eq('name', 'Sollio AG').single(), 'organization');
    const admin = must(
        await db.from('memberships').select('user_id').eq('organization_id', organization.id).eq('role', 'admin').eq('status', 'active').order('created_at').limit(1).single(),
        'admin',
    );
    let added = 0;
    for (const spec of DOCUMENTS) {
        const producer = must(await db.from('producers').select('id').eq('organization_id', organization.id).eq('reference', spec.producer).single(), spec.producer);
        const farm = spec.farm ? must(await db.from('farms').select('id').eq('producer_id', producer.id).eq('name', spec.farm).single(), spec.farm) : null;
        let practiceId = null;
        if (spec.practice) {
            const rows = must(await db.from('farm_practices').select('id, practice:practices!inner(code)').eq('farm_id', farm.id).eq('practices.code', spec.practice), spec.practice);
            practiceId = rows[0]?.id ?? null;
        }
        const existing = must(await db.from('documents').select('id').eq('producer_id', producer.id).eq('title', spec.title), 'existing');
        if (existing.length > 0) {
            console.log(`skipped (already there): ${spec.title}`);
            continue;
        }

        const id = randomUUID();
        const folder = `${organization.id}/producers/${producer.id}/${id}`;
        const image = spec.file.endsWith('.jpg');
        const contentType = image ? 'image/jpeg' : 'application/pdf';
        const filePath = `${folder}/${spec.file}`;
        must(await db.storage.from('private').upload(filePath, readFileSync(join(filesDir, spec.file)), { contentType, upsert: false }), `upload ${spec.file}`);
        let thumbnailPath = null;
        if (image) {
            thumbnailPath = `${folder}/thumbnail.jpg`;
            must(
                await db.storage.from('private').upload(thumbnailPath, readFileSync(join(filesDir, spec.file.replace('.jpg', '.thumb.jpg'))), { contentType, upsert: false }),
                `upload thumbnail of ${spec.file}`,
            );
        }
        must(
            await db.from('documents').insert({
                id,
                producer_id: producer.id,
                farm_id: farm?.id ?? null,
                farm_practice_id: practiceId,
                category: spec.category,
                title: spec.title,
                description: spec.description,
                document_date: spec.date,
                file_path: filePath,
                thumbnail_path: thumbnailPath,
                file_name: spec.file,
                mime_type: contentType,
                image_width: image ? 1600 : null,
                image_height: image ? 1000 : null,
                created_by: admin.user_id,
            }),
            `file ${spec.title}`,
        );
        added += 1;
        console.log(`filed: ${spec.title}`);
    }
    console.log(`${added} demo document(s) added.`);
};

const command = process.argv[2];
if (command === 'build') build();
else if (command === 'upload') await upload();
else {
    console.error('usage: node scripts/demo-documents.mjs build|upload');
    process.exit(1);
}
