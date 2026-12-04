// BuildTrack — Statuts et états
// Les valeurs correspondent aux enums SQL (source de vérité).
// Les labels français sont fournis pour l'affichage.

// Statuts de chantier (SQL: project_status: draft, active, paused, completed, archived)
export const PROJECT_STATUSES = {
  DRAFT: "draft",
  ACTIVE: "active",
  PAUSED: "paused",
  COMPLETED: "completed",
  ARCHIVED: "archived",
} as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[keyof typeof PROJECT_STATUSES];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Brouillon",
  active: "Actif",
  paused: "En pause",
  completed: "Terminé",
  archived: "Archivé",
};

// Statuts de transaction financière (SQL: transaction_status: brouillon, soumis, approuve, rejete, paye, annule)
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

// Statuts de tâche (SQL: task_status: todo, in_progress, blocked, done, cancelled)
export const TASK_STATUSES = {
  TODO: "todo",
  IN_PROGRESS: "in_progress",
  BLOCKED: "blocked",
  DONE: "done",
  CANCELLED: "cancelled",
} as const;

export type TaskStatus = (typeof TASK_STATUSES)[keyof typeof TASK_STATUSES];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "À faire",
  in_progress: "En cours",
  blocked: "Bloqué",
  done: "Terminé",
  cancelled: "Annulé",
};

// Priorités de tâche (SQL: task_priority: low, medium, high, urgent)
export const TASK_PRIORITIES = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  URGENT: "urgent",
} as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[keyof typeof TASK_PRIORITIES];

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Basse",
  medium: "Normale",
  high: "Haute",
  urgent: "Urgente",
};

// Statuts de mouvement (SQL: movement_type + movement_status)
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

export const MOVEMENT_STATUSES = {
  PENDING: "pending",
  VALIDATED: "validated",
  REJECTED: "rejected",
} as const;

// Statuts de présence (SQL: attendance_status: present, absent, late, half_day)
export const ATTENDANCE_STATUSES = {
  PRESENT: "present",
  ABSENT: "absent",
  LATE: "late",
  HALF_DAY: "half_day",
} as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[keyof typeof ATTENDANCE_STATUSES];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "Présent",
  absent: "Absent",
  late: "En retard",
  half_day: "Demi-journée",
};

// Modes de paiement ouvrier (SQL: payment_mode: journalier, forfait, mensuel)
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

// Statuts de membre (SQL: member_status: active, suspended, invited, removed)
export const MEMBER_STATUSES = {
  ACTIVE: "active",
  SUSPENDED: "suspended",
  INVITED: "invited",
  REMOVED: "removed",
} as const;

export type MemberStatus = (typeof MEMBER_STATUSES)[keyof typeof MEMBER_STATUSES];

export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  active: "Actif",
  suspended: "Suspendu",
  invited: "Invité",
  removed: "Retiré",
};

// Statuts d'invitation (SQL: invitation_status: pending, accepted, expired, revoked)
export const INVITATION_STATUSES = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  EXPIRED: "expired",
  REVOKED: "revoked",
} as const;

export type InvitationStatus = (typeof INVITATION_STATUSES)[keyof typeof INVITATION_STATUSES];

export const INVITATION_STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  expired: "Expirée",
  revoked: "Révoquée",
};

// Statuts de travailleur (SQL: worker_status: active, inactive, archived)
export const WORKER_STATUSES = {
  ACTIVE: "active",
  INACTIVE: "inactive",
  ARCHIVED: "archived",
} as const;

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
  "sac", "tonne", "m³", "kg", "litre", "pièce", "rouleau", "barre", "m²", "ml",
] as const;

// Types de fichiers
export const FILE_CATEGORIES = {
  DEVIS: "devis", CONTRAT: "contrat", RECU: "recu", FACTURE: "facture",
  BON_LIVRAISON: "bon_livraison", PHOTO: "photo", COMPTE_RENDU: "compte_rendu", AUTRE: "autre",
} as const;

export type FileCategory = (typeof FILE_CATEGORIES)[keyof typeof FILE_CATEGORIES];

// Types de notifications
export const NOTIFICATION_TYPES = {
  RETARD_TACHE: "retard_tache", ECHEANCE_PROCHE: "echeance_proche",
  DEPASSEMENT_BUDGET: "depassement_budget", BUDGET_PRESQUE_EPUISE: "budget_presque_epuise",
  STOCK_FAIBLE: "stock_faible", DEPENSE_A_APPROUVER: "depense_a_approuver",
  TACHE_BLOQUEE: "tache_bloquee", INFO: "info",
} as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];