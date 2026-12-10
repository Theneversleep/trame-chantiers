import { addDays, invoiceLineTotals, type Store, type Project, type Lot, type Task, type TemplateStep, type Invoice } from './domain.ts';

export function makeDemo(today: string): Store {
  const d = (days: number) => addDays(today, days);
  const projects: Project[] = [
    { id: 'agb', name: 'Villa Agbalépédogan', city: 'Lomé · Agbalépédogan', type: 'Villa', client: 'Famille Lawson', ownerId: 'ek', start: d(-58), end: d(39), status: 'En cours', budget: 48500000, description: 'Villa familiale R+1, quatre chambres, terrasse et aménagement des abords.', visual: 0 },
    { id: 'kpi', name: 'Maison Kpimé', city: 'Kpalimé · Kpimé', type: 'Maison', client: 'Famille Adjo', ownerId: 'ek', start: d(-42), end: d(58), status: 'À surveiller', budget: 32800000, description: 'Maison de plain-pied avec séjour traversant et galerie couverte.', visual: 1 },
    { id: 'bag', name: 'Villa Baguida', city: 'Lomé · Baguida', type: 'Villa', client: 'Kora Immobilier', ownerId: 'ma', start: d(-29), end: d(85), status: 'En cours', budget: 62000000, description: 'Villa contemporaine avec deux terrasses et un jardin.', visual: 0 },
    { id: 'tse', name: 'Résidence des Palmiers', city: 'Tsévié · Davié', type: 'Maison', client: 'Famille Afi', ownerId: 'ma', start: d(9), end: d(144), status: 'Planifié', budget: 24000000, description: 'Maison lumineuse de trois chambres. Études et préparation de chantier.', visual: 2 },
  ];
  const lotNames = ['Terrassement', 'Gros œuvre', 'Second œuvre', 'Finitions'];
  const lots: Lot[] = projects.flatMap(project => lotNames.map((name, index) => ({ id: project.id + '-l' + index, projectId: project.id, name, budget: Math.round(project.budget * [0.12, 0.41, 0.27, 0.2][index]) })));
  const seed = [
    ['agb', 0, 'Implantation et fouilles', -55, -35, 'Terminée'],
    ['agb', 1, 'Fondations et longrines', -34, -18, 'Terminée'],
    ['agb', 1, 'Élévation des murs', -18, -6, 'Terminée'],
    ['agb', 1, 'Coulage de la dalle R+1', -6, 3, 'En cours'],
    ['agb', 2, 'Pose des gaines électriques', 2, 14, 'En cours'],
    ['agb', 2, 'Pose des menuiseries', 6, 17, 'À faire'],
    ['agb', 3, 'Validation des finitions', 20, 32, 'À faire'],
    ['kpi', 0, 'Terrassement du terrain', -40, -25, 'Terminée'],
    ['kpi', 1, 'Livraison du fer à béton', -11, -2, 'Bloquée'],
    ['kpi', 1, 'Montage des coffrages', -1, 21, 'À faire'],
    ['kpi', 3, 'Réception du lot plomberie', 36, 36, 'À faire'],
    ['bag', 0, 'Préparation du terrain', -26, -5, 'Terminée'],
    ['bag', 1, 'Validation du coffrage', -9, -1, 'En cours'],
    ['bag', 1, 'Réglage des fondations', -4, 17, 'En cours'],
    ['bag', 2, 'Réseaux sanitaires', 25, 45, 'À faire'],
    ['bag', 3, 'Réception des travaux', 77, 77, 'À faire'],
    ['tse', 0, 'Installation de chantier', 9, 17, 'À faire'],
  ] as const;
  const tasks: Task[] = seed.map(([projectId, lot, name, start, end, status], index) => ({
    id: 't' + index, projectId, lotId: projectId + '-l' + lot, name, start: d(start), end: d(end), status,
    ownerId: projects.find(project => project.id === projectId)!.ownerId,
    dependencies: seed[index - 1]?.[0] === projectId ? ['t' + (index - 1)] : [],
    description: 'Vérifier l’état du chantier et documenter l’avancement dans le journal.',
    milestone: start === end,
  }));
  const draftLines = [
    { label: 'Pose des gaines électriques', quantity: 160, unitPrice: 12500, taxRate: 18 },
    { label: 'Réseau de plomberie encastré', quantity: 1, unitPrice: 1650000, taxRate: 18 },
    { label: 'Menuiseries aluminium', quantity: 8, unitPrice: 237500, taxRate: 18 },
  ];
  const invoiceBase = { clientType: 'Particulier', advance: 0, payments: [] };
  const invoices: Invoice[] = [
    { ...invoiceBase, id: 'i1', projectId: 'agb', client: 'Famille Lawson', name: 'Situation n° 2 · Gros œuvre', type: 'Situation de travaux', amount: 9600000, date: d(-21), due: d(-3), status: 'Enregistrée', reference: 'DEMO-2026-018', payments: [{ id: 'p1', date: d(-12), amount: 5500000, method: 'Virement' }] },
    { ...invoiceBase, id: 'i2', projectId: 'kpi', client: 'Famille Adjo', name: 'Acompte de démarrage', type: 'Acompte', amount: 3600000, date: d(-16), due: d(-1), status: 'Enregistrée', reference: 'DEMO-2026-022' },
    { ...invoiceBase, id: 'i3', projectId: 'bag', client: 'Kora Immobilier', clientType: 'Entreprise', name: 'Situation n° 1 · Fondations', type: 'Situation de travaux', amount: 8600000, date: d(-10), due: d(18), status: 'Enregistrée', reference: 'DEMO-2026-031' },
    { ...invoiceBase, id: 'i4', projectId: 'agb', client: 'Famille Lawson', name: 'Situation n° 3 · Second œuvre', type: 'Situation de travaux', amount: invoiceLineTotals(draftLines).gross, lines: draftLines, date: today, due: d(30), status: 'Brouillon' },
  ];
  const steps: TemplateStep[] = [
    { lot: 'Préparation', title: 'Installation et implantation', duration: 5 },
    { lot: 'Fondations', title: 'Terrassement et fondations', duration: 14 },
    { lot: 'Gros œuvre', title: 'Élévation des murs', duration: 21 },
    { lot: 'Second œuvre', title: 'Passage des réseaux', duration: 14 },
    { lot: 'Finitions', title: 'Peinture et finitions', duration: 14 },
    { lot: 'Réception', title: 'Visite de réception', duration: 1 },
  ];
  return {
    projects, lots, tasks, invoices, downloaded: ['agb', 'kpi'], pending: [], simulatedOffline: false,
    people: [
      { id: 'ad', name: 'Afi Dosseh', role: 'admin', email: 'afi@example.test' },
      { id: 'ek', name: 'Éric Kossi', role: 'manager', email: 'eric@example.test' },
      { id: 'ma', name: 'Mariam Akakpo', role: 'manager', email: 'mariam@example.test' },
    ],
    contacts: [
      { id: 'c1', projectId: 'agb', name: 'Kodjo Amegah', company: 'Kama Bâtiment', role: 'Chef de chantier', phone: '' },
      { id: 'c2', projectId: 'kpi', name: 'Léa Dovi', company: 'Élec du Plateau', role: 'Électricienne', phone: '' },
    ],
    journal: [
      { id: 'j1', projectId: 'agb', lotId: 'agb-l1', name: 'Préparation du coulage de la dalle', type: 'Compte rendu', date: today, author: 'Éric Kossi', notes: 'Ferraillage contrôlé. L’équipe prépare la dalle du premier niveau et sécurise les abords avant le coulage.', attachments: [], image: 2 },
      { id: 'j2', projectId: 'kpi', lotId: 'kpi-l1', name: 'Retard de livraison du fer à béton', type: 'Incident', date: d(-1), author: 'Éric Kossi', notes: 'Livraison reportée par le fournisseur. Relancer pour confirmer le nouveau créneau.', attachments: [], image: 1 },
      { id: 'j3', projectId: 'bag', lotId: 'bag-l0', name: 'Fin du terrassement', type: 'Photo', date: d(-2), author: 'Mariam Akakpo', notes: 'Les surfaces sont prêtes pour le début des fondations.', attachments: [], image: 0 },
      { id: 'j4', projectId: 'agb', lotId: 'agb-l1', name: 'Élévation et contrôle de la façade', type: 'Photo', date: d(-5), author: 'Éric Kossi', notes: 'Vue générale après contrôle de la maçonnerie et préparation des niveaux.', attachments: [], image: 0 },
    ],
    reportNotes: {
      [['agb', d(-14), today].join(':')]: 'Le ferraillage de la dalle haute est validé. Le coulage est prévu le ' + d(3).split('-').reverse().join('/') + ', avant la pose des gaines du premier niveau.',
    },
    documents: [
      { id: 'f1', projectId: 'agb', name: 'Plan architectural · niveau 0', category: 'Plan', date: d(-21), description: 'Plan de démonstration — implantation, terrasse et distribution du rez-de-chaussée.' },
      { id: 'f2', projectId: 'kpi', name: 'Devis gros œuvre', category: 'Devis', date: d(-20), description: 'Pièce de démonstration liée au lot Gros œuvre.' },
      { id: 'f3', projectId: 'bag', name: 'Compte rendu de visite', category: 'Rapport', date: d(-4), description: 'Synthèse de la visite technique des fondations.' },
    ],
    budget: [
      { id: 'b1', projectId: 'agb', lotId: 'agb-l1', name: 'Travaux de gros œuvre', type: 'quote', amount: 18600000, status: 'Accepté', date: d(-92), supplier: 'Kama Bâtiment' },
      { id: 'b2', projectId: 'agb', lotId: 'agb-l1', name: 'Paiement fondations', type: 'expense', amount: 9200000, status: 'Validée', date: d(-67), quoteId: 'b1' },
      { id: 'b3', projectId: 'agb', lotId: 'agb-l2', name: 'Menuiseries aluminium', type: 'quote', amount: 12400000, status: 'Accepté', date: d(-43), supplier: 'Atelier Aho' },
      { id: 'b4', projectId: 'agb', lotId: 'agb-l2', name: 'Acompte menuiserie', type: 'expense', amount: 4600000, status: 'Validée', date: d(-19), quoteId: 'b3' },
      { id: 'b5', projectId: 'kpi', lotId: 'kpi-l1', name: 'Matériaux et gros œuvre', type: 'quote', amount: 19700000, status: 'Accepté', date: d(-76), supplier: 'Matériaux du Plateau' },
      { id: 'b6', projectId: 'kpi', lotId: 'kpi-l1', name: 'Achat du ciment', type: 'expense', amount: 7100000, status: 'Validée', date: d(-40), quoteId: 'b5' },
      { id: 'b7', projectId: 'kpi', lotId: 'kpi-l0', name: 'Terrassement mécanisé', type: 'expense', amount: 2900000, status: 'Validée', date: d(-32) },
      { id: 'b8', projectId: 'bag', lotId: 'bag-l1', name: 'Fondations et maçonnerie', type: 'quote', amount: 24800000, status: 'Accepté', date: d(-58), supplier: 'Kama Bâtiment' },
      { id: 'b9', projectId: 'bag', lotId: 'bag-l1', name: 'Fer et sable', type: 'expense', amount: 10200000, status: 'Validée', date: d(-5), quoteId: 'b8' },
      { id: 'b10', projectId: 'bag', lotId: 'bag-l2', name: 'Pré-installation sanitaire', type: 'quote', amount: 11100000, status: 'Accepté', date: d(-22), supplier: 'Hydro Togo' },
    ],
    reserves: [
      { id: 'r1', projectId: 'agb', lotId: 'agb-l1', name: 'Reprise de l’enduit du mur nord', description: 'Reprendre la zone de finition et ajouter une photo de contrôle.', ownerId: 'ek', due: d(3), status: 'Ouverte', attachments: [] },
      { id: 'r2', projectId: 'kpi', lotId: 'kpi-l0', name: 'Remise en état du chemin d’accès', description: 'Remettre à niveau la bordure avant validation.', ownerId: 'ek', due: d(-2), status: 'En cours', attachments: [] },
    ],
    templates: [{ id: 'house', name: 'Maison', steps }, { id: 'villa', name: 'Villa', steps: [...steps.slice(0, 3), { lot: 'Gros œuvre', title: 'Coulage de la dalle R+1', duration: 10 }, ...steps.slice(3)] }],
    rules: [
      { id: 'rule1', name: 'Prévenir si une tâche est bloquée', trigger: 'task.blocked', action: 'notify', projectId: '', enabled: true },
      { id: 'rule2', name: 'Rappel avant l’échéance', trigger: 'task.soon', action: 'notify', projectId: '', enabled: true },
      { id: 'rule3', name: 'Alerter sur les retards', trigger: 'task.overdue', action: 'notify', projectId: '', enabled: true },
      { id: 'rule4', name: 'Alerter sur les dépassements de budget', trigger: 'budget.exceeded', action: 'notify', projectId: '', enabled: true },
      { id: 'rule5', name: 'Rappeler les factures échues', trigger: 'invoice.overdue', action: 'notify', projectId: '', enabled: true },
      { id: 'rule6', name: 'Relancer les réserves en retard', trigger: 'reserve.overdue', action: 'task', projectId: '', enabled: true },
    ],
    events: [], notifications: [],
  };
}
