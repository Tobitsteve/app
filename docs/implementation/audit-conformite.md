# Conformité au rapport d'audit BuildTrack v3 (mis à jour avec l'espace client)

Légende : ✅ fait et testé · 🟡 partiel · ❌ non fait

## Bugs bloquants découverts (non listés dans le rapport)

| Problème | Effet | Statut |
|---|---|---|
| RLS `organizations`/`organization_members` : un nouvel utilisateur ne pouvait pas créer son entreprise | **Onboarding impossible** sur une vraie base | ✅ RPC `create_organization` |
| Invitation insérée sans `token_hash` (colonne obligatoire) | « Inviter un utilisateur » échouait toujours | ✅ RPC `create_invitation` |
| Pas de catégories de budget par défaut | Liste vide dans Paramètres et Nouvelle dépense | ✅ créées à l'inscription + rattrapage des entreprises existantes |
| `end_date` / `assigned_to` n'existent pas en base (`planned_end_date`, `assignee_id`) | Chantiers et tâches en erreur | ✅ corrigé |
| Boutons « Nouvelle tâche », « Gérer les catégories », seuils sans action | « Rien ne s'affiche » | ✅ implémentés |
| Rôle `client` hérite de tous les droits « membre » | **Un client lit budgets, salaires, tâches, équipe de toute l'entreprise** | ✅ corrigé (prouvé par test) |
| `accept_client_invitation(hash, user_id)` | Rétrograde le patron en client ; user_id falsifiable | ✅ remplacée |
| `set_publication` sur `published_reports` | Colonne `visibility` inexistante → erreur | ✅ corrigée |
| Lien « Mot de passe oublié ? » vers une page inexistante (404) | Impossible de récupérer son compte | ✅ pages `/forgot-password`, `/reset-password`, `/auth/callback` |
| Envoi d'e-mail « réussi » sans rien envoyer | Fausse confirmation | ✅ envoi réel (Resend) ou lien affiché |
| Authentification désactivée sans configuration Supabase | **Site ouvert à tous** si variable manquante | ✅ mode fermé |
| `photo-upload` : mauvaises colonnes, SVG accepté | Photos non enregistrées ; risque XSS | ✅ corrigé |

## Phases du rapport

| Phase | Exigence | Statut |
|---|---|---|
| 2 | Cohérence statuts / colonnes / dates | ✅ |
| 3 | Inscription, onboarding, raison sociale, redirections par rôle | ✅ |
| 4 | Formulaire chantier complet (budget, dates, chef) | ✅ |
| 4 | Inviter un chef (lien) ; affecter / réaffecter avec audit + notification | ✅ · 🟡 l'invitation d'un chef n'envoie pas d'e-mail (lien à copier) |
| 5 | Menus et tableaux de bord par rôle + garde serveur + RLS | ✅ |
| 6 | KPI réels, fiche chantier (tâches, rapports, équipe, dépenses, stocks, photos) | ✅ |
| 6 | Validation patronale des rapports, notifications blocages / rapports | ✅ |
| 6 | Alertes automatiques de **dépassement budgétaire** | ❌ les seuils sont enregistrés mais aucune alerte n'est générée |
| 7 | Tests isolation inter-entreprises / inter-chantiers / client | ✅ 156 tests SQL + 20 tests unitaires, lint, build |
| 7 | Tests de bout en bout sur une vraie instance Supabase | ❌ |

## Chef de chantier
✅ chantiers affectés seulement · fiches ouvriers · présences (présent / retard / ½ journée / absent) · entrées, sorties, **pertes** de stock (validation par le magasinier/patron) · tâches et avancement · photos · rapports journalier/hebdo/mensuel · **avances de salaire en brouillon** (validées par le patron).
❌ demandes d'approvisionnement · 🟡 limites de paiement fixées par le patron (le brouillon + validation joue ce rôle, pas de plafond chiffré).

## Patron
✅ vue globale · créer / modifier / clôturer / archiver · budget · inviter / réaffecter · supervision complète par chantier · décisions sur suggestions · publication au client.
❌ « Selon délégation » : consultation des finances par le chef.

## Espace client
✅ invitation par chantier, révocable, expirable, liée à l'e-mail · vue d'ensemble · progression (graphe) · photos/vidéos (liens signés) · rapports publiés · notifications · suggestions avec suivi · aucune donnée non publiée accessible · fichiers Storage protégés.
🟡 pièce jointe dans une suggestion : protégée côté base, mais pas encore proposée dans le formulaire.

## Mobile (iPhone / Android)
✅ application installable (manifest, icônes, `apple-touch-icon`), navigation basse au pouce, zones sûres de l'encoche, cibles tactiles ≥ 44 px, graphe défilant au doigt, page hors-ligne, appareil photo direct. Non testé sur appareils physiques.
