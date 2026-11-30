// The program guide: the workbook's columns explained, where each lives in
// the platform, why it is there, and the rules the platform applies. French
// is the reference; the English text mirrors it.

export type GuideColumn = {
    /** The column as the workbook names it. */
    column: string;
    /** Where it is in the platform. */
    where: string;
    /** What it says. */
    means: string;
    /** Why the program needs it. */
    why: string;
    /** Its choices, when the workbook gives a list. */
    options?: string[];
    /** Filled by the platform. */
    computed?: boolean;
};

export type GuideContent = {
    title: string;
    intro: string;
    toc: { journey: string; smart: string; dashboard: string; practices: string; incentives: string; legend: string; catalogue: string };
    labels: { where: string; means: string; why: string; options: string; computed: string; open: string };
    journey: { title: string; body: string }[];
    smart: string[];
    dashboard: { intro: string; groups: { title: string; columns: GuideColumn[] }[] };
    practices: { intro: string; groups: { title: string; columns: GuideColumn[] }[] };
    incentives: {
        adoption: { title: string; rule: string; example: string[] };
        performance: { title: string; rule: string; example: string[] };
    };
    legend: { value: 'yes' | 'no' | 'pending' | 'na'; meaning: string }[];
    catalogue: string;
};

const fr: GuideContent = {
    title: 'Guide du programme',
    intro:
        'Le fichier du programme (Guide et légende, Tableau de bord, Pratiques de réduction) vit maintenant dans la plateforme. Chaque colonne a sa place, et la plateforme remplit ou déduit ce qu’elle peut. Voici ce que dit chaque colonne, où la trouver et pourquoi elle est là.',
    toc: {
        journey: 'Le parcours d’une ferme',
        smart: 'Ce que la plateforme fait pour vous',
        dashboard: 'Onglet « Tableau de bord »',
        practices: 'Onglet « Pratiques de réduction »',
        incentives: 'Les incitatifs',
        legend: 'Légende',
        catalogue: 'Le catalogue des pratiques',
    },
    labels: { where: 'Où', means: 'Ce que ça dit', why: 'Pourquoi', options: 'Choix', computed: 'Calculé', open: 'Ouvrir' },
    journey: [
        { title: 'Inscription', body: 'La ferme est inscrite à un projet, avec ses partenaires, ou seule en démarche volontaire (Projets → Fermes, ou Ferme → Programme).' },
        { title: 'Bilan de référence', body: 'Le bilan carbone de l’année de référence : t CO₂e, kg CO₂e/kg de lait, rapport GES (Ferme → Programme).' },
        { title: 'Plan de décarbonation', body: 'La ferme a-t-elle un plan ? On y joint le document.' },
        { title: 'Pratiques de réduction ?', body: 'Oui ou en attente : on choisit les pratiques, et l’onglet Pratiques apparaît. Non : rien à suivre.' },
        { title: 'Mise en œuvre', body: 'Pour chaque pratique : année prévue, année réelle, durée, réduction estimée, suivi, coût, subvention.' },
        { title: 'Suivi annuel', body: 'Chaque année du projet : réduction observée, preuve reçue, vérification par un conseiller → incitatif d’adoption.' },
        { title: 'Bilans du projet', body: 'Un bilan carbone par année du projet, comparé à la référence.' },
        { title: 'Fin du projet', body: 'L’incitatif de performance : calculé selon la réduction réelle par rapport à l’estimée, puis confirmé ferme par ferme (Projet → Pratiques, sous la dernière année).' },
    ],
    smart: [
        'Répondre « Oui » à « Pratiques de réduction » ouvre le choix des pratiques ; l’onglet Pratiques n’apparaît que dans ce cas (ou « En attente »).',
        'Les années du projet (ex. 2027 à 2031) sont prêtes d’avance : un bilan « À saisir » par année, et une ligne par année dans le suivi de chaque pratique.',
        'Avant l’année réelle de mise en œuvre, une année vaut « NA » : la pratique n’était pas encore en place.',
        'L’admissibilité à l’incitatif d’adoption se calcule seule : « Oui » quand la preuve est reçue et vérifiée par un conseiller.',
        'Saisir l’année réelle fait passer la pratique à « Mise en œuvre » ; une vérification la fait passer à « Vérifiée ».',
        'La durée va par défaut jusqu’à la fin du projet ; le total estimé (réduction annuelle × durée) et le total réel (somme des années) sont calculés.',
        'Joindre une preuve pour une année la classe sous cette année (quelle que soit sa date) et la marque « reçue » ; joindre le rapport GES d’une année le marque « remis ».',
        '« Champs » et « Superficie » ne s’affichent que pour les pratiques au champ ; ailleurs ils valent « NA ».',
        'L’intensité des émissions suit les productions de la ferme : par kg de lait corrigé pour une ferme laitière, par kg de viande pour des bovins de boucherie, les deux pour une ferme qui fait les deux. Dans une pratique, la plateforme compare à l’intensité du bilan de référence (1,17 → 1,137) et propose la baisse à production égale : intensité de référence × t évitées ÷ t du bilan.',
        'Chaque bilan affiche son écart avec la référence, et les incitatifs se calculent par ferme et par projet.',
        'Un projet inscrit des fermes, pas des producteurs : on choisit un producteur, ses fermes sont cochées, et on décoche celles qui ne participent pas. Le producteur participe à travers ses fermes.',
        'Deux types de projet : « Avec partenaires », quand un transformateur ou un bailleur de fonds finance ou suit le projet (il en garde au moins un, et le voit dans son portail), et « Démarche volontaire », quand une ferme indépendante fait appel au service d’elle-même, sans partenaire. Le type se choisit à la création et se change dans la carte « Projet » ; passer en démarche volontaire retire les partenaires, et retirer le dernier partenaire propose de le faire. La liste des projets se filtre par type.',
        'Intervenants externes : les organisations externes qui ne sont pas des partenaires (auditeurs, laboratoires, consultants, organismes publics) ont leur propre liste, à côté des Partenaires, et leurs propres champs : on ne choisit jamais un partenaire et un intervenant au même endroit. Seuls les partenaires participent aux projets et peuvent avoir un accès à la plateforme ; un intervenant externe n’a ni portail ni document partagé. Chacun a un ou plusieurs types, une liste que vous gérez dans Paramètres → Listes. Un projet peut nommer son vérificateur tiers (une démarche volontaire aussi), parmi les intervenants de type « Audit et vérification » : à sa création, sous ses partenaires dans la carte « Partenaires » (la carte « Vérificateur tiers » pour une démarche volontaire) ; ensuite, sur sa fiche, dans la carte « Vérificateur tiers » sous « Participants ». La fiche d’un intervenant montre ses documents (rapports de vérification, analyses) et, pour un vérificateur, les projets qu’il vérifie. Un document se lie à un intervenant externe comme à un partenaire, dans un champ à part. La liste des projets se filtre par vérificateur.',
        'Une ferme peut changer de producteur (vente, relève, incorporation, location, correction) : « Transférer » sur la fiche de la ferme. Elle part avec tout ce qui la concerne (cheptel, intrants, estimations, bilans, pratiques et leur suivi, notes, documents) et garde ses projets ; ce qui est au producteur lui reste (ses autres fermes, ses documents sans ferme, ses personnes-ressources). La fiche garde ses exploitants successifs, le projet indique qui exploitait la ferme et depuis quand, et le dernier transfert peut être annulé.',
        '« Suivi du programme » s’ouvre sur la « Vue simple » : un tableau, une ligne par ferme ou par pratique, avec l’essentiel en colonnes alignées. Un clic sur une ferme montre le reste de sa ligne du fichier (experts, coop, bilans, commentaires) ; un clic sur une pratique l’ouvre par-dessus la page ; survolez une année pour son détail. La « Vue détaillée » montre tout en cartes et la « Vue Excel » garde le tableau colonne par colonne.',
        'Les pratiques d’un projet, d’une ferme ou d’un producteur se présentent de la même façon : une ligne par pratique sous sa ferme (ou son projet), dont la ligne porte les totaux et les incitatifs ; « Tout replier » ne laisse que les fermes. La « Vue détaillée » garde une carte par pratique.',
        '« Exporter pour Excel » recrée le fichier du programme : les trois onglets, les mêmes colonnes, les mêmes couleurs et les mêmes listes déroulantes.',
        'Adresses : tous les pays, le Canada en tête. La plateforme propose les provinces et les quelque 4 800 municipalités du Canada ; une municipalité ou un code postal remplit la province, et le code postal est vérifié (A1A 1A1). Sources : Répertoire des municipalités du Québec (MAMH, CC BY 4.0) et Statistique Canada, Recensement de 2021.',
        'Les partenaires ont leur propre portail : leurs projets, les fermes inscrites (nom, municipalité, productions, nom du producteur), le suivi des pratiques et les bilans carbone. Jamais vos notes, les fiches ni les coordonnées des producteurs, ni leurs autres fermes. Un document n’y entre que s’il est partagé : un interrupteur par partenaire, « Partager avec tous » ou « Retirer à tous » sur la page du document, ou « Partager des documents » dans l’onglet Portail du partenaire ; ses utilisateurs sont avertis. Un document d’un projet se partage avec les partenaires de ce projet ; celui d’une ferme ou d’un producteur, avec les partenaires des projets où la ferme est inscrite. Dans Paramètres, un administrateur choisit ce qui arrive aux nouveaux documents : partagés avec personne, ou avec tous les partenaires de leurs projets en cours ; au moment d’ajouter un document, on peut toujours le garder pour l’équipe. Ils voient aussi les rencontres où vous les invitez (ils apparaissent sous « Partenaires » dans les participants). « Voir son portail » montre exactement ce qu’ils voient.',
        'Listes de l’organisation (Paramètres → Listes) : types de partenaire, types de client, types de rencontre et catégories de documents. Chacune part des valeurs par défaut ; les administrateurs les renomment, les décrivent, leur donnent un emoji et une couleur, en ajoutent et changent l’ordre. Une valeur déjà utilisée ne se supprime pas : on l’archive, elle reste où elle est mais n’est plus proposée. Celles dont la plateforme se sert (rapport GES, plan de décarbonation, preuve d’adoption, « Autre » pour les documents ; « Absence » au calendrier) gardent leur nom et restent proposées. La liste déroulante « Type de client » du fichier Excel suit celle de l’organisation.',
        'Productions d’une ferme : la même liste pour toutes les organisations, alignée sur la classification de l’industrie, le SCIAN Canada 2022 de Statistique Canada (élevage, sous-secteur 112 ; cultures, 111), avec l’acériculture (SCIAN 111994) en plus. Le code SCIAN de chaque production s’affiche sous son nom. Les fermes marquées « Mixte » ou « Autre » ont reçu les productions de leur cheptel.',
    ],
    dashboard: {
        intro: 'Une ligne par ferme. Dans la plateforme : la fiche de la ferme, onglet Programme ; vue d’ensemble dans « Suivi du programme ».',
        groups: [
            {
                title: 'La ferme',
                columns: [
                    { column: 'Ferme', where: 'Fiche de la ferme', means: 'Le nom du site de production.', why: 'Le programme suit chaque ferme séparément : une entreprise peut en avoir plusieurs.' },
                    { column: 'Producteur', where: 'Fiche du producteur ; Ferme → Profil → Producteur', means: 'La personne ou l’entreprise qui exploite la ferme aujourd’hui (ses exploitants précédents sont listés sur la fiche de la ferme).', why: 'C’est elle qui s’engage dans le projet et reçoit les incitatifs. Si la ferme change de mains, « Transférer » la donne au nouveau producteur sans qu’elle quitte ses projets.' },
                    { column: 'Adresse', where: 'Ferme → Profil → Emplacement', means: 'L’adresse du site.', why: 'Identifier la ferme et planifier les visites de vérification.' },
                    { column: 'Type d’activité', where: 'Ferme → Profil → Productions', means: 'La production de la ferme (ex. ferme laitière).', why: 'Les pratiques proposées et l’intensité par kg de lait dépendent de la production.' },
                    { column: 'Coop', where: 'Ferme → Programme → Coopérative et client', means: 'La coopérative du réseau dont la ferme est membre (ex. Avantis).', why: 'Savoir quelle coopérative accompagne la ferme et à qui rendre compte.' },
                    {
                        column: 'Type de client',
                        where: 'Ferme → Programme → Coopérative et client',
                        means: 'La relation avec la coopérative : client de tous ses services, ou d’un seul.',
                        why: 'Savoir quelles données la coop a déjà sur la ferme, et ce qu’il faudra recueillir.',
                        options: ['100 % client', 'Lactascan uniquement', 'PAEF uniquement'],
                    },
                ],
            },
            {
                title: 'Experts-conseils',
                columns: [
                    { column: 'Agro', where: 'Ferme → Programme → Experts-conseils', means: 'L’expert-conseil en agronomie et agroenvironnement qui suit la ferme.', why: 'Savoir qui contacter et qui accompagne la mise en œuvre.' },
                    { column: 'Végétal', where: 'Ferme → Programme → Experts-conseils', means: 'L’expert-conseil en production végétale.', why: 'Les pratiques au champ passent par lui.' },
                    { column: 'Laitier', where: 'Ferme → Programme → Experts-conseils', means: 'L’expert-conseil en production laitière.', why: 'Les pratiques sur le troupeau (ration, santé, traite) passent par lui.' },
                ],
            },
            {
                title: 'Bilan carbone - Réf',
                columns: [
                    { column: 'Année de Ref', where: 'Ferme → Programme → Bilans carbone (ligne Référence)', means: 'L’année que décrit le bilan de départ.', why: 'Toutes les réductions se mesurent par rapport à cette année-là.' },
                    { column: 'Année de collecte', where: 'Bilans carbone', means: 'L’année où les données du bilan ont été recueillies.', why: 'Savoir de quand datent les chiffres.' },
                    { column: 't CO2 eq', where: 'Bilans carbone', means: 'Les émissions totales de la ferme pour l’année, tous gaz convertis en équivalent CO₂.', why: 'Le point de départ chiffré du projet.' },
                    {
                        column: 'kg CO2eq/kg lait',
                        where: 'Bilans carbone',
                        means: 'L’intensité : les émissions divisées par le lait produit, en kg de lait corrigé pour le gras et la protéine (le lait ramené à 4 % de gras et 3,3 % de protéine, pour comparer les fermes et les années). Elle vient du rapport GES.',
                        why: 'Une ferme qui grandit peut émettre plus au total en s’améliorant par litre : l’intensité le montre.',
                    },
                    {
                        column: 'kg CO2eq/kg viande (ajouté)',
                        where: 'Bilans carbone (fermes de bovins de boucherie)',
                        means: 'L’intensité d’une ferme bovine : les émissions par kg de viande, selon le rapport GES.',
                        why: 'Une ferme de boucherie ne produit pas de lait : son intensité se compte par kg de viande. La colonne n’apparaît que pour une ferme qui élève des bovins de boucherie.',
                    },
                    { column: 'Rapport GES', where: 'Bilans carbone (avec le fichier joint)', means: 'Le rapport de gaz à effet de serre a-t-il été remis ?', why: 'C’est la pièce officielle du bilan.', options: ['oui', 'non', 'en attente'] },
                ],
            },
            {
                title: 'Démarche',
                columns: [
                    { column: 'Plan de décarbonation', where: 'Ferme → Programme → Démarche', means: 'La ferme a-t-elle un plan qui liste les pratiques retenues ?', why: 'Le plan précède les pratiques ; on y joint le document.', options: ['oui', 'non', 'en attente'] },
                    {
                        column: 'Pratiques de réduction',
                        where: 'Ferme → Programme → Démarche',
                        means: 'La ferme adopte-t-elle des pratiques de réduction ?',
                        why: 'C’est l’interrupteur : à « Oui » ou « En attente », on choisit les pratiques et l’onglet Pratiques apparaît ; à « Non », il n’y a rien à suivre. Choisir des pratiques pour la ferme depuis un projet la passe à « Oui ».',
                        options: ['oui', 'non', 'en attente'],
                    },
                ],
            },
            {
                title: 'Bilans carbone - Projet (une série par année : 2027 … 2031)',
                columns: [
                    { column: 'Année de collecte AAAA', where: 'Bilans carbone (une ligne par année du projet)', means: 'L’année où les données de cette année du projet ont été recueillies.', why: 'Suivre la collecte, année par année.' },
                    { column: 't CO2 eq - année AAAA', where: 'Bilans carbone', means: 'Les émissions de la ferme cette année-là.', why: 'Mesurer la baisse : la plateforme affiche l’écart en % avec la référence.' },
                    { column: 'kg CO2eq/kg - année AAAA', where: 'Bilans carbone', means: 'L’intensité cette année-là (par kg de lait corrigé ; par kg de viande pour une ferme bovine).', why: 'Voir l’amélioration par kg produit.' },
                    { column: 'Rapport GES - année AAAA', where: 'Bilans carbone (avec le fichier joint)', means: 'Le rapport de cette année a-t-il été remis ?', why: 'La preuve du bilan annuel.', options: ['oui', 'non', 'en attente'] },
                ],
            },
            {
                title: 'Autres',
                columns: [{ column: 'Commentaires', where: 'Ferme → Programme → Commentaires', means: 'Ce qui ne rentre pas dans une case.', why: 'Garder le contexte (report, rénovation, relève…).' }],
            },
        ],
    },
    practices: {
        intro: 'Une ligne par pratique d’une ferme. Dans la plateforme : la fiche de la ferme, onglet Pratiques (une fiche par pratique, avec son suivi, ses notes et ses documents).',
        groups: [
            {
                title: 'La pratique',
                columns: [
                    { column: 'Ferme, Producteur', where: 'La ferme de la pratique', means: 'Où la pratique est adoptée.', why: 'Les incitatifs se calculent par ferme.' },
                    { column: 'Pratiques de réduction', where: 'Choisir les pratiques, sur la ferme ou dans le projet pour chacune de ses fermes (catalogue des Paramètres)', means: 'Le geste qui réduit les émissions, choisi dans la liste du guide (A1 … V6).', why: 'Chaque pratique a sa réduction estimée et son suivi.' },
                    { column: 'Date prévue de mise en œuvre', where: 'Pratique → Modifier', means: 'L’année où la ferme prévoit de commencer.', why: 'Planifier ; par défaut, le début du projet.' },
                    { column: 'Date réelle de mise en œuvre', where: 'Pratique → Modifier', means: 'L’année où la pratique a vraiment commencé.', why: 'Avant cette année, la pratique ne compte pas (NA) ; la saisir la fait passer à « Mise en œuvre ».' },
                    { column: 'Durée', where: 'Pratique → Modifier', means: 'Le nombre d’années comptées dans le projet.', why: 'Total estimé = réduction annuelle × durée. Par défaut de la première année des incitatifs jusqu’à la fin du projet (A1 : 2027 → 2031 = 5 ans).' },
                    { column: 'Champs, Superficie (ha)', where: 'Pratique → Modifier (pratiques au champ)', means: 'Les champs concernés et leur surface.', why: 'La réduction d’une pratique au champ dépend de la surface ; « NA » pour le troupeau ou le lisier.' },
                ],
            },
            {
                title: 'Réduction annuelle estimée',
                columns: [
                    { column: 't CO2 eq', where: 'Pratique → Modifier', means: 'Ce que la pratique devrait éviter chaque année.', why: 'L’objectif : il sert à l’incitatif de performance.' },
                    { column: '%', where: 'Pratique → Modifier', means: 'La même réduction en pourcentage.', why: 'Comparer des fermes de tailles différentes.' },
                    {
                        column: 'Intensité des émissions : kg CO2eq/kg lait, kg CO2eq/kg viande (ajouté)',
                        where: 'Pratique → Modifier, sous la réduction annuelle',
                        means: 'De combien la pratique devrait faire baisser l’intensité : par kg de lait corrigé pour une ferme laitière, par kg de viande pour des bovins de boucherie (selon les productions de la ferme).',
                        why: 'Certaines pratiques (traites, santé, âge au premier vêlage) font surtout produire plus avec le même troupeau : le total baisse peu, l’intensité beaucoup. La plateforme propose la baisse à production égale (A1 : 1,17 × 50 t ÷ 1 791 t = 0,033), à ajuster si la production augmente.',
                    },
                    { column: 'Suivi et accompagnement', where: 'Pratique → Modifier', means: 'Un conseiller accompagne-t-il la ferme pour cette pratique ?', why: 'Planifier l’accompagnement.', options: ['oui', 'non', 'en attente'] },
                    { column: 'Coût', where: 'Pratique → Modifier', means: 'L’ordre de grandeur du coût pour la ferme.', why: 'Prioriser, et voir où une aide est nécessaire.', options: ['faible', 'moyen', 'élevé'] },
                    { column: 'Subvention', where: 'Pratique → Modifier', means: 'Une aide financière couvre-t-elle une partie du coût ?', why: 'Une pratique chère sans aide risque d’être abandonnée.', options: ['oui', 'non', 'en attente'] },
                ],
            },
            {
                title: 'Réduction réelle observée - années 2027 … 2031 (une série par année)',
                columns: [
                    { column: 't CO2 eq, % - année AAAA', where: 'Pratique → Suivi annuel', means: 'La réduction réellement mesurée cette année-là.', why: 'Comparer au prévu ; leur somme est le total réel.' },
                    { column: 'Preuve reçue - année AAAA', where: 'Pratique → Suivi annuel (et « Joindre une preuve »)', means: 'La pièce qui prouve l’adoption cette année est-elle arrivée (facture, registre, rapport) ?', why: 'Sans preuve, pas d’incitatif d’adoption.', options: ['oui', 'non', 'en attente'] },
                    { column: 'Vérification par un conseiller - année AAAA', where: 'Pratique → Suivi annuel', means: 'Un conseiller a-t-il vérifié l’adoption ?', why: 'Le guide paie l’incitatif d’adoption quand l’adoption est vérifiée.', options: ['oui', 'non', 'en attente'] },
                    {
                        column: 'Admissibilité à l’incitatif d’adoption - année AAAA',
                        where: 'Pratique → Suivi annuel',
                        means: 'Cette année compte-t-elle pour l’incitatif d’adoption ?',
                        why: 'Calculée : oui = preuve reçue + vérifiée ; non si l’une est refusée ; NA avant la mise en œuvre.',
                        options: ['oui', 'non', 'en attente', 'NA'],
                        computed: true,
                    },
                ],
            },
            {
                title: 'Totaux et performance',
                columns: [
                    { column: 't CO2 eq - total réel', where: 'Pratique, et total de la ferme', means: 'La somme des réductions observées.', why: 'Ce qui a vraiment été évité.', computed: true },
                    { column: 't CO2 eq - total estimé', where: 'Pratique, et total de la ferme', means: 'Réduction annuelle × durée.', why: 'L’objectif sur la durée.', computed: true },
                    { column: 'Admissibilité à l’incitatif de performance', where: 'Pratique → Modifier', means: 'La pratique compte-t-elle pour l’incitatif de fin de projet ?', why: 'Réponse consignée pour le versement de fin de projet. Comme dans le fichier, la formule du montant n’en tient pas compte.', options: ['oui', 'non', 'en attente'] },
                    { column: 'Total - incitatif de performance ($)', where: 'Total de la ferme, par projet', means: 'Le montant de fin de projet pour la ferme.', why: 'Montant × total réel ÷ total estimé de la ferme, la formule du fichier : 8 500 $ × 325 ÷ 350 = 7 893 $. Plafonné au montant. Affiché sous la dernière année du projet : cliquez dessus pour voir le calcul. Il compte dans les incitatifs une fois confirmé.', computed: true },
                ],
            },
            {
                title: 'Ajouté par la plateforme',
                columns: [
                    { column: 'Avancement', where: 'Pratique (étapes cliquables)', means: 'Prévue → En cours → Mise en œuvre → Vérifiée, ou Abandonnée.', why: 'Voir d’un coup d’œil où en est chaque pratique.' },
                    { column: 'Notes, documents', where: 'Pratique', means: 'Le fil des notes de l’équipe, et les preuves, factures et rapports (avec leurs versions).', why: 'Tout ce qui concerne la pratique au même endroit.' },
                    {
                        column: 'Première année des incitatifs',
                        where: 'Projet → Incitatifs',
                        means: 'L’année à partir de laquelle le projet compte. Les années d’avant servent à la préparation : signature en 2026, planification en 2027, incitatifs dès 2028.',
                        why: 'Le suivi, l’incitatif d’adoption, les durées et les totaux partent de cette année : 2028 → 2032 = 5 ans, soit au plus 5 × 1 500 $ + 8 500 $ par ferme. Une année d’avant est « NA ». Vide : dès le début du projet.',
                    },
                    {
                        column: 'Vérification par un tiers, preuve du tiers - année AAAA',
                        where: 'Pratique → Suivi annuel',
                        means: 'Un organisme externe (auditeur, vérificateur) a-t-il vérifié l’adoption cette année, et a-t-il remis une preuve (rapport, attestation) ?',
                        why: 'Pour information : garder la trace d’une vérification externe. N’entre ni dans les résultats ni dans l’admissibilité à l’incitatif.',
                        options: ['oui', 'non', 'en attente'],
                    },
                ],
            },
        ],
    },
    incentives: {
        adoption: {
            title: 'Incitatif à l’adoption (1 500 $ par année)',
            rule: 'Versé chaque année dès que l’adoption d’au moins une des pratiques prévues a été vérifiée, sans calcul au prorata du nombre de pratiques adoptées.',
            example: [
                'Ferme Test, 2027 : A1 vérifiée (A3 pas encore en place) → 1 500 $',
                '2028 : A1 vérifiée → 1 500 $',
                '2029, 2030, 2031 : A1 et A3 vérifiées → 1 500 $ par année (pas 3 000 $)',
                'Total : 5 années × 1 500 $ = 7 500 $',
            ],
        },
        performance: {
            title: 'Incitatif de performance (8 500 $ à la fin)',
            rule: 'Versé à la fin du projet, proportionnellement au niveau d’atteinte des objectifs : réduction réelle ÷ réduction estimée. Jusque-là, le montant est seulement calculé. À la fin du projet, un administrateur ou un gestionnaire ouvre le calcul de chaque ferme (Projet → Pratiques, sous la dernière année), confirme le montant ou le modifie : c’est alors qu’il compte dans les incitatifs du projet.',
            example: [
                'A1 : réel 250 t, estimé 250 t (50 t/an × 5 ans)',
                'A3 : réel 75 t, estimé 100 t (25 t/an × 4 ans)',
                'Ferme : 325 t ÷ 350 t = 93 %',
                'Calculé : 8 500 $ × 325 ÷ 350 = 7 893 $',
                'Confirmé à la fin du projet → 7 893 $ comptés',
            ],
        },
    },
    legend: [
        { value: 'yes', meaning: 'C’est fait, reçu ou confirmé.' },
        { value: 'no', meaning: 'Ce n’est pas fait, ou c’est refusé.' },
        { value: 'pending', meaning: 'Prévu ou en cours : on attend une pièce ou une réponse.' },
        { value: 'na', meaning: 'Ne s’applique pas (ex. une année avant la mise en œuvre).' },
    ],
    catalogue: 'Les pratiques que les fermes peuvent choisir, avec ce qu’elles changent. Les administrateurs les gèrent dans Paramètres.',
};

const en: GuideContent = {
    title: 'Program guide',
    intro:
        'The program’s workbook (Guide et légende, Tableau de bord, Pratiques de réduction) now lives in the platform. Each column has its place, and the platform fills in or deduces what it can. Here is what each column says, where to find it and why it is there.',
    toc: {
        journey: 'A farm’s journey',
        smart: 'What the platform does for you',
        dashboard: 'The “Tableau de bord” sheet',
        practices: 'The “Pratiques de réduction” sheet',
        incentives: 'The incentives',
        legend: 'Legend',
        catalogue: 'The practice catalogue',
    },
    labels: { where: 'Where', means: 'What it says', why: 'Why', options: 'Choices', computed: 'Computed', open: 'Open' },
    journey: [
        { title: 'Enrollment', body: 'The farm is enrolled in a project, with its partners, or on its own as a voluntary approach (Projects → Farms, or Farm → Program).' },
        { title: 'Reference assessment', body: 'The carbon assessment of the reference year: t CO₂e, kg CO₂e/kg of milk, GHG report (Farm → Program).' },
        { title: 'Decarbonization plan', body: 'Does the farm have a plan? Attach the document.' },
        { title: 'Reduction practices?', body: 'Yes or pending: choose the practices, and the Practices tab appears. No: nothing to follow.' },
        { title: 'Implementation', body: 'For each practice: planned year, actual year, duration, estimated reduction, follow-up, cost, subsidy.' },
        { title: 'Yearly follow-up', body: 'Each project year: observed reduction, proof received, verification by an advisor → adoption incentive.' },
        { title: 'Project assessments', body: 'One carbon assessment per project year, compared with the reference.' },
        { title: 'End of the project', body: 'The performance incentive: calculated from the observed against the estimated reduction, then confirmed farm by farm (Project → Practices, under the last year).' },
    ],
    smart: [
        'Answering “Yes” to “Reduction practices” opens the choice of practices; the Practices tab only shows then (or when “Pending”).',
        'The project years (e.g. 2027 to 2031) are ready in advance: one assessment “To enter” per year, and one row per year in each practice’s follow-up.',
        'Before the actual implementation year, a year counts as “N/A”: the practice was not in place yet.',
        'Eligibility for the adoption incentive computes itself: “Yes” once the proof is received and verified by an advisor.',
        'Entering the actual year makes the practice “Implemented”; a verification makes it “Verified”.',
        'The duration runs to the end of the project by default; the estimated total (yearly reduction × duration) and the observed total (sum of the years) are computed.',
        'Attaching a proof for a year files it under that year (whatever its date) and marks it “received”; attaching a year’s GHG report marks it “delivered”.',
        '“Fields” and “Area” only show for field practices; elsewhere they read “N/A”.',
        'Emission intensity follows the farm’s productions: per kg of corrected milk (FPCM) for a dairy farm, per kg of meat for beef cattle, both for a farm that does both. In a practice, the platform compares with the reference assessment’s intensity (1.17 → 1.137) and suggests the reduction at equal production: reference intensity × tonnes avoided ÷ the reference tonnes.',
        'Each assessment shows its change from the reference, and the incentives are computed per farm and per project.',
        'A project enrolls farms, not producers: pick a producer, their farms come ticked, and untick those not taking part. The producer takes part through their farms.',
        'Two types of project: “With partners”, when a processor or a funder funds or follows the project (it keeps at least one, and they see it in their portal), and “Voluntary approach” (démarche volontaire), when an independent farm asks for the service itself, without partners. The type is chosen when the project is created and changed in its “Project” card; becoming a voluntary approach removes the partners, and removing the last partner offers to do it. The projects list can be filtered by type.',
        'External parties: the outside organizations that are not partners (auditors, laboratories, consultants, public bodies) have their own list, next to Partners, and their own fields: a partner and an external party are never picked in the same place. Only partners take part in projects and can be given access to the platform; an external party has no portal and is shared no document. Each has one or several types, a list you manage under Settings → Lists. A project can name its third-party verifier (a voluntary approach too), among the external parties of type “Audit and verification”: when it is created, under its partners in the “Partners” card (the “Third-party verifier” card for a voluntary approach); then, on its page, in the “Third-party verifier” card under “Participants”. An external party’s page shows its documents (verification reports, analyses) and, for a verifier, the projects it verifies. A document is linked to an external party like to a partner, in a field of its own. The projects list can be filtered by verifier.',
        'A farm can change producer (sale, next generation, incorporation, lease, correction): “Transfer” on the farm’s page. It leaves with everything about it (livestock, inputs, estimates, assessments, practices and their follow-up, notes, documents) and keeps its projects; what belongs to the producer stays with them (their other farms, their documents without a farm, their contacts). The farm’s page keeps its successive producers, the project shows who ran the farm and since when, and the latest handover can be undone.',
        '“Program tracking” opens on the “Simple view”: a table, one line per farm or per practice, with the essentials in aligned columns. Click a farm to see the rest of its row of the workbook (advisors, coop, assessments, comments); click a practice to open it over the page; hover a year for its details. The “Detailed view” shows everything in cards and the “Excel view” keeps the column-by-column table.',
        'The practices of a project, a farm or a producer look the same: one line per practice under its farm (or project), whose line carries the totals and the incentives; “Collapse all” leaves only the farms. The “Detailed view” keeps one card per practice.',
        '“Export for Excel” rebuilds the program workbook: the three sheets, the same columns, the same colours and the same drop-down lists.',
        'Addresses: every country, Canada first. The platform suggests Canada’s provinces and its 4,800 or so municipalities; a municipality or a postal code fills in the province, and the postal code is checked (A1A 1A1). Sources: Répertoire des municipalités du Québec (MAMH, CC BY 4.0) and Statistics Canada, 2021 Census.',
        'Partners have a portal of their own: their projects, the enrolled farms (name, town, productions, producer’s name), the practices’ follow-up and the carbon assessments. Never your notes, the producers’ records or contact details, nor their other farms. A document only gets there once shared: a switch per partner, “Share with all” or “Remove from all” on the document’s page, or “Share documents” in the partner’s Portal tab; its users are told. A project’s document can be shared with that project’s partners; a farm’s or a producer’s, with the partners of the projects the farm is enrolled in. In Settings, an admin chooses what happens to new documents: shared with no one, or with every partner of their running projects; when adding a document, it can always be kept for the team. They also see the meetings you invite them to (they are listed under “Partners” among the participants). “View their portal” shows exactly what they see.',
        'Your organization’s lists (Settings → Lists): partner types, client types, meeting types and document categories. Each starts from the default values; admins rename and describe them, give them an emoji and a colour, add their own and change the order. A value already in use cannot be deleted: archive it, it stays where it is but is no longer offered. Those the platform relies on (GHG report, decarbonization plan, proof of adoption, “Other” for documents; “Time off” in the calendar) keep their name and stay offered. The Excel file’s “Client type” drop-down follows the organization’s list.',
        'A farm’s productions: the same list for every organization, aligned with the industry’s classification, Statistics Canada’s NAICS Canada 2022 (animals, subsector 112; crops, 111), with maple syrup (NAICS 111994) added. Each production shows its NAICS code under its name. Farms marked “Mixed” or “Other” were given the productions of their livestock.',
    ],
    dashboard: {
        intro: 'One row per farm. In the platform: the farm’s page, Program tab; an overview in “Program tracking”.',
        groups: [
            {
                title: 'The farm',
                columns: [
                    { column: 'Ferme', where: 'The farm’s page', means: 'The name of the production site.', why: 'The program follows each farm separately: a company can have several.' },
                    { column: 'Producteur', where: 'The producer’s page; Farm → Profile → Producer', means: 'The person or company running the farm today (its earlier producers are listed on the farm’s page).', why: 'They commit to the project and receive the incentives. If the farm changes hands, “Transfer” gives it to the new producer without it leaving its projects.' },
                    { column: 'Adresse', where: 'Farm → Profile → Location', means: 'The site’s address.', why: 'Identify the farm and plan verification visits.' },
                    { column: 'Type d’activité', where: 'Farm → Profile → Productions', means: 'What the farm produces (e.g. dairy).', why: 'The practices offered and the intensity per kg of milk depend on it.' },
                    { column: 'Coop', where: 'Farm → Program → Cooperative and client', means: 'The network cooperative the farm belongs to (e.g. Avantis).', why: 'Know which coop supports the farm and who to report to.' },
                    {
                        column: 'Type de client',
                        where: 'Farm → Program → Cooperative and client',
                        means: 'The relationship with the coop: client of all its services, or of one.',
                        why: 'Know what data the coop already has on the farm, and what to collect.',
                        options: ['100% client', 'Lactascan only', 'PAEF only'],
                    },
                ],
            },
            {
                title: 'Expert advisors (Experts-conseils)',
                columns: [
                    { column: 'Agro', where: 'Farm → Program → Expert advisors', means: 'The agronomy and agri-environment advisor following the farm.', why: 'Know who to contact and who supports the implementation.' },
                    { column: 'Végétal', where: 'Farm → Program → Expert advisors', means: 'The crop production advisor.', why: 'Field practices go through them.' },
                    { column: 'Laitier', where: 'Farm → Program → Expert advisors', means: 'The dairy production advisor.', why: 'Herd practices (ration, health, milking) go through them.' },
                ],
            },
            {
                title: 'Bilan carbone - Réf (reference assessment)',
                columns: [
                    { column: 'Année de Ref', where: 'Farm → Program → Carbon assessments (Reference row)', means: 'The year the starting assessment describes.', why: 'Every reduction is measured against that year.' },
                    { column: 'Année de collecte', where: 'Carbon assessments', means: 'The year the assessment’s data was collected.', why: 'Know how recent the figures are.' },
                    { column: 't CO2 eq', where: 'Carbon assessments', means: 'The farm’s total emissions for the year, every gas converted to CO₂ equivalent.', why: 'The project’s starting figure.' },
                    {
                        column: 'kg CO2eq/kg lait',
                        where: 'Carbon assessments',
                        means: 'The intensity: emissions divided by the milk produced, in kg of fat- and protein-corrected milk (FPCM: milk brought to 4 % fat and 3.3 % protein, so farms and years compare). It comes from the GHG report.',
                        why: 'A growing farm can emit more in total while improving per litre: intensity shows it.',
                    },
                    {
                        column: 'kg CO2eq/kg viande (added)',
                        where: 'Carbon assessments (beef farms)',
                        means: 'A beef farm’s intensity: emissions per kg of meat, from the GHG report.',
                        why: 'A beef farm produces no milk: its intensity counts per kg of meat. The column only shows for a farm that raises beef cattle.',
                    },
                    { column: 'Rapport GES', where: 'Carbon assessments (with the file attached)', means: 'Has the greenhouse gas report been delivered?', why: 'It is the assessment’s official document.', options: ['yes', 'no', 'pending'] },
                ],
            },
            {
                title: 'Approach',
                columns: [
                    { column: 'Plan de décarbonation', where: 'Farm → Program → Approach', means: 'Does the farm have a plan listing the practices chosen?', why: 'The plan comes before the practices; attach the document.', options: ['yes', 'no', 'pending'] },
                    {
                        column: 'Pratiques de réduction',
                        where: 'Farm → Program → Approach',
                        means: 'Does the farm adopt reduction practices?',
                        why: 'It is the switch: “Yes” or “Pending” lets you choose the practices and shows the Practices tab; “No” means nothing to follow. Choosing practices for the farm from a project sets it to “Yes”.',
                        options: ['yes', 'no', 'pending'],
                    },
                ],
            },
            {
                title: 'Bilans carbone - Projet (one set per year: 2027 … 2031)',
                columns: [
                    { column: 'Année de collecte YYYY', where: 'Carbon assessments (one row per project year)', means: 'The year this project year’s data was collected.', why: 'Follow the collection, year by year.' },
                    { column: 't CO2 eq - année YYYY', where: 'Carbon assessments', means: 'The farm’s emissions that year.', why: 'Measure the decrease: the platform shows the change in % from the reference.' },
                    { column: 'kg CO2eq/kg - année YYYY', where: 'Carbon assessments', means: 'The intensity that year (per kg of corrected milk; per kg of meat for a beef farm).', why: 'See the improvement per kg produced.' },
                    { column: 'Rapport GES - année YYYY', where: 'Carbon assessments (with the file attached)', means: 'Has this year’s report been delivered?', why: 'The proof of the yearly assessment.', options: ['yes', 'no', 'pending'] },
                ],
            },
            {
                title: 'Other',
                columns: [{ column: 'Commentaires', where: 'Farm → Program → Comments', means: 'What does not fit in a box.', why: 'Keep the context (postponement, renovation, succession…).' }],
            },
        ],
    },
    practices: {
        intro: 'One row per practice of a farm. In the platform: the farm’s page, Practices tab (one card per practice, with its follow-up, notes and documents).',
        groups: [
            {
                title: 'The practice',
                columns: [
                    { column: 'Ferme, Producteur', where: 'The practice’s farm', means: 'Where the practice is adopted.', why: 'Incentives are computed per farm.' },
                    { column: 'Pratiques de réduction', where: 'Choose the practices, on the farm or in the project for each of its farms (catalogue in Settings)', means: 'The action that cuts emissions, picked from the guide’s list (A1 … V6).', why: 'Each practice has its estimated reduction and its follow-up.' },
                    { column: 'Date prévue de mise en œuvre', where: 'Practice → Edit', means: 'The year the farm plans to start.', why: 'Planning; by default, the project’s start.' },
                    { column: 'Date réelle de mise en œuvre', where: 'Practice → Edit', means: 'The year the practice really started.', why: 'Before that year the practice does not count (N/A); entering it makes it “Implemented”.' },
                    { column: 'Durée', where: 'Practice → Edit', means: 'The number of years counted in the project.', why: 'Estimated total = yearly reduction × duration. By default from the first incentive year to the project’s end (A1: 2027 → 2031 = 5 years).' },
                    { column: 'Champs, Superficie (ha)', where: 'Practice → Edit (field practices)', means: 'The fields concerned and their area.', why: 'A field practice’s reduction depends on the area; “N/A” for herd or manure.' },
                ],
            },
            {
                title: 'Réduction annuelle estimée (estimated yearly reduction)',
                columns: [
                    { column: 't CO2 eq', where: 'Practice → Edit', means: 'What the practice should avoid every year.', why: 'The goal: it drives the performance incentive.' },
                    { column: '%', where: 'Practice → Edit', means: 'The same reduction as a percentage.', why: 'Compare farms of different sizes.' },
                    {
                        column: 'Emission intensity: kg CO2eq/kg lait, kg CO2eq/kg viande (added)',
                        where: 'Practice → Edit, under the yearly reduction',
                        means: 'How much the practice should lower the intensity: per kg of corrected milk for a dairy farm, per kg of meat for beef cattle (as the farm’s productions say).',
                        why: 'Some practices (milkings, health, age at first calving) mostly produce more with the same herd: the total drops a little, the intensity a lot. The platform suggests the reduction at equal production (A1: 1.17 × 50 t ÷ 1,791 t = 0.033), to adjust when production rises.',
                    },
                    { column: 'Suivi et accompagnement', where: 'Practice → Edit', means: 'Does an advisor support the farm with this practice?', why: 'Plan the support.', options: ['yes', 'no', 'pending'] },
                    { column: 'Coût', where: 'Practice → Edit', means: 'The rough cost for the farm.', why: 'Prioritise, and see where help is needed.', options: ['low', 'medium', 'high'] },
                    { column: 'Subvention', where: 'Practice → Edit', means: 'Does a subsidy cover part of the cost?', why: 'An expensive practice without help may be abandoned.', options: ['yes', 'no', 'pending'] },
                ],
            },
            {
                title: 'Réduction réelle observée - 2027 … 2031 (one set per year)',
                columns: [
                    { column: 't CO2 eq, % - année YYYY', where: 'Practice → Yearly follow-up', means: 'The reduction actually measured that year.', why: 'Compare with the plan; their sum is the observed total.' },
                    { column: 'Preuve reçue - année YYYY', where: 'Practice → Yearly follow-up (and “Attach a proof”)', means: 'Has the document proving adoption that year arrived (invoice, register, report)?', why: 'No proof, no adoption incentive.', options: ['yes', 'no', 'pending'] },
                    { column: 'Vérification par un conseiller - année YYYY', where: 'Practice → Yearly follow-up', means: 'Has an advisor verified the adoption?', why: 'The guide pays the adoption incentive once adoption is verified.', options: ['yes', 'no', 'pending'] },
                    {
                        column: 'Admissibilité à l’incitatif d’adoption - année YYYY',
                        where: 'Practice → Yearly follow-up',
                        means: 'Does this year count for the adoption incentive?',
                        why: 'Computed: yes = proof received + verified; no if either is refused; N/A before implementation.',
                        options: ['yes', 'no', 'pending', 'N/A'],
                        computed: true,
                    },
                ],
            },
            {
                title: 'Totals and performance',
                columns: [
                    { column: 't CO2 eq - total réel', where: 'Practice, and the farm total', means: 'The sum of the observed reductions.', why: 'What was really avoided.', computed: true },
                    { column: 't CO2 eq - total estimé', where: 'Practice, and the farm total', means: 'Yearly reduction × duration.', why: 'The goal over the duration.', computed: true },
                    { column: 'Admissibilité à l’incitatif de performance', where: 'Practice → Edit', means: 'Does the practice count for the end-of-project incentive?', why: 'An answer kept for the end-of-project payment. As in the workbook, the amount’s formula does not use it.', options: ['yes', 'no', 'pending'] },
                    { column: 'Total - incitatif de performance ($)', where: 'The farm total, per project', means: 'The farm’s end-of-project amount.', why: 'Amount × the farm’s observed total ÷ estimated total, the workbook’s formula: $8,500 × 325 ÷ 350 = $7,893. Capped at the amount. Shown under the project’s last year: click it to see the calculation. It counts in the incentives once confirmed.', computed: true },
                ],
            },
            {
                title: 'Added by the platform',
                columns: [
                    { column: 'Progress', where: 'Practice (clickable steps)', means: 'Planned → In progress → Implemented → Verified, or Abandoned.', why: 'See at a glance where each practice stands.' },
                    { column: 'Notes, documents', where: 'Practice', means: 'The team’s thread of notes, and the proofs, invoices and reports (with their versions).', why: 'Everything about the practice in one place.' },
                    {
                        column: 'First incentive year',
                        where: 'Project → Incentives',
                        means: 'The year from which the project counts. The years before it are preparation: signing in 2026, planning in 2027, incentives from 2028.',
                        why: 'The follow-up, the adoption incentive, the durations and the totals start that year: 2028 → 2032 = 5 years, so at most 5 × $1,500 + $8,500 per farm. An earlier year is “NA”. Empty: from the start of the project.',
                    },
                    {
                        column: 'Third-party verification, third-party proof - year YYYY',
                        where: 'Practice → Yearly follow-up',
                        means: 'Has an outside body (auditor, verifier) verified the adoption that year, and has it provided a proof (report, certificate)?',
                        why: 'For information: keep track of an outside verification. Not used in the results or the incentive eligibility.',
                        options: ['yes', 'no', 'pending'],
                    },
                ],
            },
        ],
    },
    incentives: {
        adoption: {
            title: 'Adoption incentive ($1,500 per year)',
            rule: 'Paid every year once the adoption of at least one of the planned practices has been verified, not prorated by the number of practices adopted.',
            example: [
                'Ferme Test, 2027: A1 verified (A3 not in place yet) → $1,500',
                '2028: A1 verified → $1,500',
                '2029, 2030, 2031: A1 and A3 verified → $1,500 per year (not $3,000)',
                'Total: 5 years × $1,500 = $7,500',
            ],
        },
        performance: {
            title: 'Performance incentive ($8,500 at the end)',
            rule: 'Paid at the end of the project, in proportion to how far the goals were reached: observed reduction ÷ estimated reduction. Until then the amount is only calculated. At the end of the project, an administrator or a manager opens each farm’s calculation (Project → Practices, under the last year) and confirms the amount, or changes it: that is when it counts in the project’s incentives.',
            example: [
                'A1: observed 250 t, estimated 250 t (50 t/yr × 5 years)',
                'A3: observed 75 t, estimated 100 t (25 t/yr × 4 years)',
                'Farm: 325 t ÷ 350 t = 93%',
                'Calculated: $8,500 × 325 ÷ 350 = $7,893',
                'Confirmed at the end of the project → $7,893 counted',
            ],
        },
    },
    legend: [
        { value: 'yes', meaning: 'Done, received or confirmed.' },
        { value: 'no', meaning: 'Not done, or refused.' },
        { value: 'pending', meaning: 'Planned or under way: waiting for a document or an answer.' },
        { value: 'na', meaning: 'Does not apply (e.g. a year before implementation).' },
    ],
    catalogue: 'The practices farms can choose, with what they change. Admins manage them in Settings.',
};

export const GUIDE: Record<'fr' | 'en', GuideContent> = { fr, en };
