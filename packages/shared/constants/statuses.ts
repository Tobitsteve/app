// BuildTrack — Statuts et états

// Statuts de chantier
export const PROJECT_STATUSES = {
  BROUILLON: "brouillon",
  ACTIF: "actif",
  EN_PAUSE: "en_pause",
  TERMINE: "termine",
  ARCHIVE: "archive",
} as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[keyof typeof PROJECT_STATUSES];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  brouillon: "Brouillon",
  actif: "Actif",
  en_pause: "En pause",
  termine: "Terminé",
  archive: "Archivé",
};

// Statuts de transaction financière
export const TRANSACTION_STATUSES = {
  BROUILLON: "brouillon",
  SOUMIS: "soumis",
  APPROUVE: "approuve",
  REJETE: "rejete",
  PAYE: "paye",
  ANNULE: "annule",
} as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[keyof typeof TRANSACTION_STATUSES];

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  brouillon: "Brouillon",
  soumis: "Soumis",
  approuve: "Approuvé",
  rejete: "Rejeté",
  paye: "Payé",
  annule: "Annulé",
};

// Types de transaction
export const TRANSACTION_TYPES = {
  RECETTE: "recette",
  DEPENSE: "depense",
} as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[keyof typeof TRANSACTION_TYPES];

// Statuts de tâche
export const TASK_STATUSES = {
  A_FAIRE: "a_faire",
  EN_COURS: "en_cours",
  BLOQUE: "bloque",
  A_VERIFIER: "a_verifier",
  TERMINE: "termine",
} as const;

export type TaskStatus = (typeof TASK_STATUSES)[keyof typeof TASK_STATUSES];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  bloque: "Bloqué",
  a_verifier: "À vérifier",
  termine: "Terminé",
};

// Priorités de tâche
export const TASK_PRIORITIES = {
  BASSE: "basse",
  NORMALE: "normale",
  HAUTE: "haute",
  URGENTE: "urgente",
} as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[keyof typeof TASK_PRIORITIES];

// Statuts de stock
export const STOCK_MOVEMENT_TYPES = {
  ENTREE: "entree",
  SORTIE: "sortie",
  TRANSFERT: "transfert",
  AJUSTEMENT: "ajustement",
} as const;

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[keyof typeof STOCK_MOVEMENT_TYPES];

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  entree: "Réception (entrée)",
  sortie: "Consommation (sortie)",
  transfert: "Transfert entre chantiers",
  ajustement: "Ajustement d'inventaire",
};

// Statuts de présence
export const ATTENDANCE_STATUSES = {
  PRESENT: "present",
  ABSENT: "absent",
  DEMI_JOURNEE: "demi_journee",
  REPOS: "repos",
  AUTRE: "autre",
} as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[keyof typeof ATTENDANCE_STATUSES];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "Présent",
  absent: "Absent",
  demi_journee: "Demi-journée",
  repos: "Repos",
  autre: "Autre",
};

// Modes de paiement ouvrier
export const PAYMENT_MODES = {
  JOURNALIER: "journalier",
  FORFAIT: "forfait",
  MENSUEL: "mensuel",
} as const;

export type PaymentMode = (typeof PAYMENT_MODES)[keyof typeof PAYMENT_MODES];

// Modes de paiement transaction
export const PAYMENT_METHODS = {
  ESPECES: "especes",
  VIREMENT: "virement",
  MOBILE_MONEY: "mobile_money",
  CHEQUE: "cheque",
} as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  especes: "Espèces",
  virement: "Virement bancaire",
  mobile_money: "Mobile Money",
  cheque: "Chèque",
};

// Catégories de budget par défaut
export const DEFAULT_BUDGET_CATEGORIES = [
  { name: "Matériaux", order: 1 },
  { name: "Main-d'œuvre", order: 2 },
  { name: "Transport", order: 3 },
  { name: "Location d'équipements", order: 4 },
  { name: "Sous-traitance", order: 5 },
  { name: "Frais administratifs", order: 6 },
  { name: "Autres", order: 7 },
];

// Unités de matériaux
export const MATERIAL_UNITS = [
  "sac",
  "tonne",
  "m³",
  "kg",
  "litre",
  "pièce",
  "rouleau",
  "barre",
  "m²",
  "ml",
] as const;

// Types de fichiers
export const FILE_CATEGORIES = {
  DEVIS: "devis",
  CONTRAT: "contrat",
  RECU: "recu",
  FACTURE: "facture",
  BON_LIVRAISON: "bon_livraison",
  PHOTO: "photo",
  COMPTE_RENDU: "compte_rendu",
  AUTRE: "autre",
} as const;

export type FileCategory = (typeof FILE_CATEGORIES)[keyof typeof FILE_CATEGORIES];

// Types de notifications
export const NOTIFICATION_TYPES = {
  RETARD_TACHE: "retard_tache",
  ECHEANCE_PROCHE: "echeance_proche",
  DEPASSEMENT_BUDGET: "depassement_budget",
  BUDGET_PRESQUE_EPUISE: "budget_presque_epuise",
  STOCK_FAIBLE: "stock_faible",
  DEPENSE_A_APPROUVER: "depense_a_approuver",
  TACHE_BLOQUEE: "tache_bloquee",
  INFO: "info",
} as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];