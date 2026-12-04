# Sécurité de BuildTrack

Ce document explique **comment les données des entreprises sont protégées**, **ce que vous devez configurer vous-même** (le code seul ne suffit pas) et **les limites honnêtes** de cette protection. Aucune application n'est « 100 % sécurisée » : l'objectif est de rendre une attaque très difficile et de limiter les dégâts si quelque chose échoue.

## 1. Principe : la base de données est la dernière barrière

Les menus et redirections de l'interface ne sont **pas** une protection : un attaquant peut appeler Supabase directement avec son propre compte. Toute la sécurité repose donc sur la **RLS** (Row Level Security) PostgreSQL, testée automatiquement.

| Menace | Protection |
|---|---|
| Une entreprise lit les données d'une autre | RLS sur 100 % des tables ; `organization_id` **immuable** ; contrôle que le `project_id` appartient bien à l'`organization_id` de la ligne |
| Un chef de chantier lit/écrit un chantier qui n'est pas le sien | `can_access_project()` sur tâches, stocks, présences, salaires, ouvriers, rapports, fichiers ; ouvriers visibles seulement s'ils sont sur ses chantiers |
| Un client voit des données internes (budget, salaires, équipe) | Le rôle `client` n'est **jamais** un membre interne ; il lit uniquement des **vues** sans colonnes sensibles et le contenu **publié** |
| Un employé se promeut patron | Trigger anti-escalade : seul un patron gère patrons/admins ; personne ne change son propre rôle ; impossible de retirer le dernier patron |
| Un chef s'auto-valide (stock, paiement, dépense, rapport, publication) | Les politiques et triggers imposent le statut initial ; seule la fonction métier du bon rôle peut valider |
| Faux journal d'audit / fausses notifications | Insertion directe interdite ; seul le serveur (triggers) écrit l'audit |
| Vol de lien d'invitation | Jeton aléatoire de 256 bits, **stocké haché**, expirant (7 j / 14 j), à usage unique, révocable, lié à l'e-mail de l'invité, jamais de rétrogradation d'un employé |
| Fichiers privés (photos, rapports) lus par un tiers | Bucket **privé**, 10 Mo max, types limités (JPG/PNG/WebP/PDF/MP4), accès par chemin `{entreprise}/{chantier}/…`, liens signés de 5 min, client = uniquement fichiers publiés |
| Appel direct des fonctions SQL par un anonyme | `EXECUTE` retiré à `anon` sur toutes les fonctions ; aucun droit table pour `anon` |

Les 156 tests de `supabase/tests/` rejouent ces attaques : `sudo bash supabase/tests/run.sh`. **Ils doivent rester verts** (la CI les exécute).

## 2. Protection de l'application web

- **Mode fermé** : si la configuration Supabase manque, aucune route métier n'est accessible (l'ancien code désactivait l'authentification !). Le faux client « mock » n'existe plus qu'avec `NEXT_PUBLIC_ENABLE_MOCK=1` et **jamais en production**.
- **Garde par rôle côté serveur** (middleware) : client confiné à `/client`, chef à `/chef`, etc.
- **Content-Security-Policy avec nonce** (bloque l'injection de scripts / XSS), `X-Frame-Options: DENY` (anti-clickjacking), HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`.
- **Redirections sûres** (pas de *open redirect*), erreurs de connexion génériques (pas d'énumération de comptes), mots de passe ≥ 10 caractères avec lettres + chiffres.
- **Routes API** : contrôle d'origine (anti-CSRF), limitation de débit, validation stricte du jeton, aucune fuite de message d'erreur interne.
- **Service worker** : ne met en cache que des fichiers statiques publics. Aucune donnée d'entreprise ne reste lisible sur un téléphone après déconnexion.
- **Chaîne d'approvisionnement** : `npm audit` en CI (0 faille connue en production au moment de la livraison), Dependabot hebdomadaire.

## 3. ✅ Checklist à faire dans Supabase (obligatoire avant la mise en ligne)

**Authentication → Providers / Settings**
- [ ] **Confirm email : activé** (sinon l'e-mail d'une invitation ne prouve rien).
- [ ] **Minimum password length : 10**, activer la vérification des mots de passe compromis (*Leaked password protection*) si votre offre le permet.
- [ ] **Rate limits** : laisser les limites par défaut ou les durcir (connexions, e-mails, OTP).
- [ ] **Authentication → URL Configuration** : *Site URL* = votre domaine ; *Redirect URLs* = uniquement vos domaines, dont `https://votre-domaine/auth/callback` (réinitialisation de mot de passe) ; retirer `localhost` en production.
- [ ] Activer **MFA (TOTP)** au moins pour les comptes patron.
- [ ] Configurer un **SMTP personnalisé** (les e-mails par défaut sont très limités).
- [ ] Désactiver les inscriptions publiques si vous préférez n'accepter que les invités.

**Database / Project Settings**
- [ ] Appliquer les migrations **001 → 008** dans l'ordre (`supabase db push`).
- [ ] **Backups** : activer les sauvegardes quotidiennes (et *Point-in-Time Recovery* si possible). Testez une restauration.
- [ ] Vérifier qu'aucune table n'a la RLS désactivée : `select tablename from pg_tables where schemaname='public' and not rowsecurity;` → **0 ligne**.
- [ ] **Network Restrictions** : limiter l'accès direct à la base (port 5432) à vos IP.
- [ ] Ne **jamais** utiliser la clé `service_role` dans ce projet, ni la mettre dans une variable `NEXT_PUBLIC_*`. Si elle a fuité : la régénérer immédiatement.

**Storage**
- [ ] Le bucket `buildtrack-files` est créé **privé** par la migration 008 ; vérifiez qu'il n'est pas passé en « Public ».

## 4. Hébergement et exploitation

- Hébergez derrière **HTTPS uniquement** (Vercel, Cloudflare, etc.) ; activez un **WAF / protection DDoS** (Cloudflare gratuit suffit pour démarrer). La limitation de débit du code est « par instance » : le WAF fournit la protection globale.
- Variables secrètes **uniquement** dans le tableau de bord de l'hébergeur, jamais dans Git (`.env*` est ignoré).
- Sur GitHub : dépôt **privé**, protection de la branche `main`, **2FA obligatoire**, activer *Secret scanning* et *Dependabot alerts*.
- Surveillez la table `audit_logs` (affectations, publications, décisions) : toute action sensible y est tracée.
- Réponse à incident : révoquer les sessions (Supabase → Authentication → Users), régénérer les clés, consulter `audit_logs`, informer les entreprises concernées.

## 5. Limites connues (soyez-en conscient)

- **Pas de test d'intrusion externe** : les tests fournis sont automatisés ; un audit professionnel reste recommandé avant d'héberger des données réelles sensibles.
- La limitation de débit applicative est en mémoire (par instance serveur).
- L'authentification à deux facteurs est **proposée par Supabase mais non imposée** par le code.
- Les politiques Storage et la configuration Auth ci-dessus dépendent de **votre projet Supabase** : je n'ai pas pu les tester sur votre instance réelle (tests faits sur PostgreSQL 16 avec une imitation de Supabase).
- La délégation « le chef voit les finances internes » n'est pas implémentée (le chef n'accède pas à `/finances`).

## 6. Signaler une faille

Écrivez à l'adresse indiquée dans `apps/web/public/.well-known/security.txt` (à personnaliser). Ne publiez pas la faille avant correction.
