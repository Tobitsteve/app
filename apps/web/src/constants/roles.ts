// BuildTrack — Rôles et permissions

export const ROLES = {
  PATRON: "patron",
  ADMIN: "admin",
  CONDUCTEUR: "conducteur",
  COMPTABLE: "comptable",
  MAGASINIER: "magasinier",
  CLIENT: "client",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  patron: "Patron / Administrateur",
  admin: "Administrateur",
  conducteur: "Chef de chantier / Conducteur",
  comptable: "Comptable / Gestionnaire",
  magasinier: "Magasinier",
  client: "Client",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  patron: "Configure l'entreprise, crée les chantiers, gère les utilisateurs, budgets, validations et rapports.",
  admin: "Administrateur avec accès complet à l'entreprise.",
  conducteur: "Suit les chantiers affectés, met à jour les tâches, saisit les dépenses et mouvements de stock.",
  comptable: "Contrôle les pièces, recettes, dépenses, paiements et rapports financiers.",
  magasinier: "Enregistre les réceptions, sorties, transferts et inventaires.",
  client: "Consulte les informations publiées sur son chantier et envoie des suggestions.",
};

// Permissions par défaut par rôle
export const DEFAULT_PERMISSIONS: Record<Role, Record<string, boolean>> = {
  patron: {
    create_company: true, create_project: true, view_all_projects: true, create_expense: true,
    approve_expense: true, view_budget: true, manage_stock: true, manage_personnel: true,
    update_progress: true, manage_users: true, export_reports: true,
    manage_clients: true, control_publication: true, review_suggestions: true, approve_major_changes: true,
  },
  admin: {
    create_company: true, create_project: true, view_all_projects: true, create_expense: true,
    approve_expense: true, view_budget: true, manage_stock: true, manage_personnel: true,
    update_progress: true, manage_users: true, export_reports: true,
    manage_clients: true, control_publication: true, review_suggestions: true, approve_major_changes: true,
  },
  conducteur: {
    create_company: false, create_project: false, view_all_projects: false, create_expense: true,
    approve_expense: false, view_budget: false, manage_stock: true, manage_personnel: false,
    update_progress: true, manage_users: false, export_reports: false,
    manage_clients: false, control_publication: false, review_suggestions: true, approve_major_changes: false,
    // can_publish_client : accordé explicitement par le patron
    can_publish_client: false,
  },
  comptable: {
    create_company: false, create_project: false, view_all_projects: false, create_expense: true,
    approve_expense: false, view_budget: true, manage_stock: false, manage_personnel: false,
    update_progress: false, manage_users: false, export_reports: true,
    manage_clients: false, control_publication: false, review_suggestions: false, approve_major_changes: false,
  },
  magasinier: {
    create_company: false, create_project: false, view_all_projects: false, create_expense: false,
    approve_expense: false, view_budget: false, manage_stock: true, manage_personnel: false,
    update_progress: false, manage_users: false, export_reports: false,
    manage_clients: false, control_publication: false, review_suggestions: false, approve_major_changes: false,
  },
  client: {
    create_company: false, create_project: false, view_all_projects: false, create_expense: false,
    approve_expense: false, view_budget: false, manage_stock: false, manage_personnel: false,
    update_progress: false, manage_users: false, export_reports: false,
    manage_clients: false, control_publication: false, review_suggestions: false, approve_major_changes: false,
    // Le client peut envoyer des suggestions si autorisé
    send_suggestions: true,
  },
};