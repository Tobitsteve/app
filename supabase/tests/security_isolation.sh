. /tmp/h.sh
PASS=0; FAIL=0
ok()  { PASS=$((PASS+1)); echo "  ✅ $1"; }
ko()  { FAIL=$((FAIL+1)); echo "  ❌ $1  → obtenu: $2"; }
# expect_eq "label" "attendu" "obtenu"
eq()  { [ "$2" = "$3" ] && ok "$1" || ko "$1 (attendu $2)" "$3"; }
# denied "label" "<sortie sql>"  → succès si ERROR/permission dans la sortie
denied() { echo "$2" | grep -qiE "error|(UPDATE|DELETE) 0" && ok "$1" || ko "$1 (devait être refusé)" "$2"; }
allowed() { if echo "$2" | grep -qi "error"; then ko "$1 (devait réussir)" "$2"; elif echo "$2" | grep -qE "(UPDATE|DELETE) 0"; then ko "$1 (0 ligne modifiée)" "$2"; elif [ -z "$2" ]; then ko "$1 (aucun résultat)" "vide"; else ok "$1"; fi; }
OA=aaaaaaaa-0000-0000-0000-000000000001; P1=a0000000-0000-0000-0000-0000000000f1; P2=a0000000-0000-0000-0000-0000000000f2
W1=c0000000-0000-0000-0000-000000000001; W2=c0000000-0000-0000-0000-000000000002; WB=c0000000-0000-0000-0000-000000000003

echo "1. Onboarding"
ORG=$(as $C1 "select public.create_organization('Ma Société','Ma Société SARL','CM','XAF','Africa/Douala') ;" | tail -1)
echo "$ORG" | grep -qE '^[0-9a-f-]{36}$' && ok "création d'entreprise via RPC" || ko "création d'entreprise" "$ORG"
eq "le créateur est patron actif" "patron|active" "$(as $C1 "select role||'|'||status from organization_members where user_id='$C1';")"
eq "6 catégories de budget par défaut" "6" "$(as $C1 "select count(*) from budget_categories;")"
denied "insertion directe d'une entreprise refusée" "$(as $C1 "insert into organizations(name) values ('Pirate');")"
denied "auto-ajout direct comme patron d'une autre entreprise refusé" "$(as $C1 "insert into organization_members(organization_id,user_id,role,status) values ('$OA','$C1','patron','active');")"
denied "anonyme : lecture des chantiers refusée" "$(printf "set role anon;\nselect count(*) from projects;\n" | su postgres -c 'psql -X -q -t -A -d bt' 2>&1)"

echo "2. Isolation par chantier (chef A2, affecté à P1 seulement)"
eq "ouvriers visibles" "1" "$(as $A2 "select count(*) from workers;")"
eq "salaires visibles" "1" "$(as $A2 "select count(*) from worker_payments;")"
eq "présences visibles" "0" "$(as $A2 "select count(*) from attendance_records;")"
eq "tâches visibles" "1" "$(as $A2 "select count(*) from tasks;")"
eq "chantiers visibles" "1" "$(as $A2 "select count(*) from projects;")"
eq "patron A1 voit tout (2 chantiers, 2 ouvriers)" "2|2" "$(as $A1 "select (select count(*) from projects)||'|'||(select count(*) from workers);")"
allowed "A2 enregistre une présence sur P1 pour son ouvrier" "$(as $A2 "insert into attendance_records(organization_id,worker_id,project_id,attendance_date,author_id) values ('$OA','$W1','$P1',current_date,'$A2');")"
denied "A2 ne peut pas écrire de présence sur P2" "$(as $A2 "insert into attendance_records(organization_id,worker_id,project_id,attendance_date,author_id) values ('$OA','$W2','$P2',current_date-1,'$A2');")"
denied "A2 ne peut pas pointer l'ouvrier de P2 sur P1" "$(as $A2 "insert into attendance_records(organization_id,worker_id,project_id,attendance_date,author_id) values ('$OA','$W2','$P1',current_date-2,'$A2');")"
denied "A2 ne peut pas créer de chantier" "$(as $A2 "insert into projects(organization_id,name) values ('$OA','Pirate');")"
denied "A2 ne peut pas changer le budget de P1" "$(as $A2 "update projects set budget_total=99 where id='$P1';")"
allowed "A2 peut modifier la description de P1" "$(as $A2 "update projects set description='ok' where id='$P1';")"
allowed "A2 crée un ouvrier dans son périmètre" "$(as $A2 "insert into workers(organization_id,full_name,daily_rate,created_by) values ('$OA','Nouvel ouvrier',6000,'$A2');")"
denied "A2 ne peut pas changer le salaire d'un ouvrier" "$(as $A2 "update workers set daily_rate=1 where id='$W1';")"
allowed "A2 saisit un paiement brouillon sur P1" "$(as $A2 "insert into worker_payments(organization_id,worker_id,project_id,amount,author_id) values ('$OA','$W1','$P1',10000,'$A2');")"
denied "A2 ne peut pas saisir un paiement approuvé" "$(as $A2 "insert into worker_payments(organization_id,worker_id,project_id,amount,author_id,status) values ('$OA','$W1','$P1',10000,'$A2','paye');")"
denied "A2 ne peut pas payer sur P2" "$(as $A2 "insert into worker_payments(organization_id,worker_id,project_id,amount,author_id) values ('$OA','$W2','$P2',10000,'$A2');")"

echo "3. Isolation entre entreprises (patron B1)"
eq "B1 ne voit aucune donnée de A" "0|0|0|0" "$(as $B1 "select (select count(*) from projects where organization_id='$OA')||'|'||(select count(*) from workers where organization_id='$OA')||'|'||(select count(*) from tasks where organization_id='$OA')||'|'||(select count(*) from organizations where id='$OA');")"
denied "B1 ne peut pas créer de tâche dans un chantier de A" "$(as $B1 "insert into tasks(organization_id,project_id,title,created_by) values ('$OA','$P1','x','$B1');")"
denied "A1 ne peut pas affecter un ouvrier de B à un chantier de A" "$(as $A1 "insert into worker_assignments(organization_id,worker_id,project_id,start_date) values ('$OA','$WB','$P1',current_date);")"
denied "une ligne ne peut pas changer d'entreprise" "$(as $A1 "update workers set organization_id='bbbbbbbb-0000-0000-0000-000000000001' where id='$W1';")"

echo "4. Escalade de privilèges"
sup "update organization_members set role='admin' where user_id='$A3';" >/dev/null
denied "un admin ne peut pas se promouvoir patron" "$(as $A3 "update organization_members set role='patron' where user_id='$A3';")"
denied "un admin ne peut pas promouvoir un chef en patron" "$(as $A3 "update organization_members set role='patron' where user_id='$A2';")"
denied "un patron ne peut pas se rétrograder (dernier patron)" "$(as $A1 "update organization_members set role='comptable' where user_id='$A1';")"
sup "update organization_members set role='conducteur' where user_id='$A3';" >/dev/null
denied "faux journal d'audit refusé" "$(as $A2 "insert into audit_logs(organization_id,user_id,action,entity_type) values ('$OA','$A1','delete','projects');")"
denied "notification vers un utilisateur d'une autre entreprise refusée" "$(as $A2 "insert into notifications(organization_id,user_id,title) values ('$OA','$B1','Phishing');")"

echo "5. Invitations"
TOK=$(as $A1 "select public.create_invitation('$OA','nouveau-chef@test.cm','conducteur');" | tail -1)
[ ${#TOK} -eq 64 ] && ok "jeton généré (64 car.), affiché une fois" || ko "jeton" "$TOK"
eq "le jeton brut n'est pas stocké" "0" "$(sup "select count(*) from invitations where token_hash='$TOK';")"
denied "un chef ne peut pas inviter" "$(as $A2 "select public.create_invitation('$OA','x@test.cm','conducteur');")"
denied "rôle patron non invitable" "$(as $A1 "select public.create_invitation('$OA','x@test.cm','patron');")"
denied "écriture directe dans invitations refusée" "$(as $A1 "insert into invitations(organization_id,email,role,token_hash,expires_at) values ('$OA','h@test.cm','patron','abc',now()+interval '1 day');")"
denied "mauvais e-mail ne peut pas accepter" "$(as $C1 "select public.accept_invitation('$TOK');")"
NEWU=00000000-0000-0000-0000-0000000000d1
sup "insert into auth.users(id,email) values ('$NEWU','nouveau-chef@test.cm');" >/dev/null
allowed "le bon e-mail accepte" "$(as $NEWU "select public.accept_invitation('$TOK');")"
eq "le nouveau membre est conducteur actif" "conducteur|active" "$(sup "select role||'|'||status from organization_members where user_id='$NEWU';")"
denied "le jeton ne sert qu'une fois" "$(as $NEWU "select public.accept_invitation('$TOK');")"
denied "jeton inconnu refusé" "$(as $NEWU "select public.accept_invitation('deadbeef');")"

echo "6. Affectation d'un chef"
denied "un chef ne peut pas affecter" "$(as $A2 "select public.assign_project_chef('$P1','$A3');")"
denied "on ne peut affecter qu'un conducteur" "$(as $A1 "select public.assign_project_chef('$P1','$A1');")"
allowed "le patron affecte A3 au chantier P1" "$(as $A1 "select 'ok' from (select public.assign_project_chef('$P1','$A3')) x;")"
eq "A2 perd l'accès à P1" "0" "$(as $A2 "select count(*) from projects where id='$P1';")"
eq "A3 voit maintenant P1 et P2" "2" "$(as $A3 "select count(*) from projects;")"
eq "l'affectation est tracée dans l'audit" "1" "$(sup "select count(*) from audit_logs where action='assign_chef';")"
eq "A3 a été notifié" "1" "$(as $A3 "select count(*) from notifications where type='assignment';")"

echo "7. Rapports et notifications patron"
sup "select public.assign_project_chef('$P1','$A2')" >/dev/null 2>&1; as $A1 "select public.assign_project_chef('$P1','$A2');" >/dev/null
allowed "le chef transmet un rapport sur son chantier" "$(as $A2 "insert into project_reports(organization_id,project_id,report_type,period_start,period_end,summary,progress_percent,author_id) values ('$OA','$P1','daily',current_date,current_date,'Coulage de la dalle terminé',40,'$A2');")"
denied "le chef ne peut pas rapporter sur un autre chantier" "$(as $A2 "insert into project_reports(organization_id,project_id,report_type,period_start,period_end,summary,author_id) values ('$OA','$P2','daily',current_date,current_date,'x y z','$A2');")"
denied "le chef ne peut pas se valider lui-même" "$(as $A2 "update project_reports set status='reviewed' where author_id='$A2';")"
eq "le patron a reçu la notification" "1" "$(as $A1 "select count(*) from notifications where type='report';")"
allowed "le patron valide le rapport" "$(as $A1 "update project_reports set status='reviewed', reviewed_by='$A1', reviewed_at=now() where author_id='$A2';")"
as $A2 "update tasks set status='blocked' where id='d0000000-0000-0000-0000-000000000001';" >/dev/null
eq "tâche bloquée → patron notifié" "1" "$(as $A1 "select count(*) from notifications where type='task_blocked';")"

echo "8. Stock et finances"
M=e0000000-0000-0000-0000-000000000001
sup "insert into stock_movements(organization_id,project_id,material_id,movement_type,quantity,author_id,status,validator_id,validated_at) values ('$OA','$P1','$M','entree',100,'$A1','validated','$A1',now());" >/dev/null
allowed "le chef déclare une sortie de stock (en attente)" "$(as $A2 "insert into stock_movements(organization_id,project_id,material_id,movement_type,quantity,author_id) values ('$OA','$P1','$M','sortie',5,'$A2');")"
denied "le chef ne peut pas valider son propre mouvement" "$(as $A2 "insert into stock_movements(organization_id,project_id,material_id,movement_type,quantity,author_id,status) values ('$OA','$P1','$M','entree',500,'$A2','validated');")"
denied "le chef ne peut pas auto-valider après coup" "$(as $A2 "update stock_movements set status='validated' where author_id='$A2';")"
denied "mouvement vers un chantier non autorisé refusé" "$(as $A2 "insert into stock_movements(organization_id,project_id,material_id,movement_type,quantity,author_id,to_project_id) values ('$OA','$P1','$M','transfert',1,'$A2','$P2');")"
allowed "le chef saisit une dépense brouillon" "$(as $A2 "insert into financial_transactions(organization_id,project_id,type,amount,author_id) values ('$OA','$P1','depense',1000,'$A2');")"
denied "le chef ne peut pas approuver sa dépense" "$(as $A2 "update financial_transactions set status='approuve' where author_id='$A2';")"

echo "9. Structure"
eq "tables publiques sans RLS" "0" "$(sup "select count(*) from pg_tables where schemaname='public' and not rowsecurity;")"
eq "fonctions exécutables par anon" "0" "$(sup "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute');")"

echo "10. ESPACE CLIENT — étanchéité"
D1=00000000-0000-0000-0000-0000000000e1; D2=00000000-0000-0000-0000-0000000000e2
sup "insert into auth.users(id,email) values ('$D1','client1@test.cm'),('$D2','client2@test.cm');" >/dev/null
T1=$(as $A1 "select public.create_client_invitation('$P1','client1@test.cm');" | tail -1)
T2=$(as $A1 "select public.create_client_invitation('$P2','client2@test.cm');" | tail -1)
[ ${#T1} -eq 64 ] && ok "invitation client : jeton généré côté base (64 car.)" || ko "jeton client" "$T1"
eq "le jeton brut n'est pas stocké" "0" "$(sup "select count(*) from project_client_invitations where token_hash in ('$T1','$T2');")"
denied "un chef ne peut pas inviter un client" "$(as $A2 "select public.create_client_invitation('$P1','x@test.cm');")"
denied "le patron B ne peut pas inviter sur un chantier de A" "$(as $B1 "select public.create_client_invitation('$P1','x@test.cm');")"
denied "on ne peut pas inviter un employé comme client" "$(as $A1 "select public.create_client_invitation('$P1','patron-a@test.cm');")"
denied "mauvais compte ne peut pas accepter" "$(as $D2 "select public.accept_client_invitation('$T1');")"
denied "anciennes fonctions dangereuses supprimées (hash + user_id fournis)" "$(as $D1 "select public.accept_client_invitation('abc','$D1');")"
allowed "le bon compte accepte" "$(as $D1 "select public.accept_client_invitation('$T1');")"
allowed "client 2 accepte son invitation (chantier P2)" "$(as $D2 "select public.accept_client_invitation('$T2');")"
denied "le jeton est à usage unique" "$(as $D1 "select public.accept_client_invitation('$T1');")"
eq "le patron A1 est toujours patron" "patron" "$(sup "select role from organization_members where user_id='$A1' and organization_id='$OA';")"

echo "   — le client D1 (lié à P1 uniquement) ne voit rien d'interne"
for t in projects tasks workers worker_payments worker_assignments attendance_records stock_movements materials suppliers financial_transactions project_budgets budget_categories project_reports files audit_logs notifications invitations; do
  eq "table $t : 0 ligne" "0" "$(as $D1 "select count(*) from $t;")"
done
eq "profils : seulement le sien" "1" "$(as $D1 "select count(*) from profiles;")"
eq "adhésions : seulement la sienne" "1" "$(as $D1 "select count(*) from organization_members;")"
eq "entreprise : lit son nom" "1" "$(as $D1 "select count(*) from organizations;")"
eq "vue chantiers : exactement P1" "$P1" "$(as $D1 "select id from client_published_projects;")"
eq "le client 2 ne voit que P2" "$P2" "$(as $D2 "select id from client_published_projects;")"
denied "le client ne peut pas modifier un chantier" "$(as $D1 "update projects set name='x' where id='$P1';")"
denied "le client ne peut pas créer de tâche" "$(as $D1 "insert into tasks(organization_id,project_id,title,created_by) values ('$OA','$P1','x','$D1');")"
denied "le client ne peut pas créer de dépense" "$(as $D1 "insert into financial_transactions(organization_id,project_id,type,amount,author_id) values ('$OA','$P1','depense',1,'$D1');")"
denied "le client ne peut pas s'ajouter à un autre chantier" "$(as $D1 "insert into project_clients(organization_id,project_id,user_id,status) values ('$OA','$P2','$D1','active');")"
denied "le client ne peut pas se donner un rôle interne" "$(as $D1 "update organization_members set role='patron' where user_id='$D1';")"

echo "   — publication contrôlée"
sup "insert into project_updates(id,organization_id,project_id,title,progress,author_id) values ('f0000000-0000-0000-0000-000000000001','$OA','$P1','Dalle coulée',40,'$A2'),('f0000000-0000-0000-0000-000000000002','$OA','$P1','Note interne',10,'$A2');" >/dev/null
eq "non publié = invisible au client" "0" "$(as $D1 "select count(*) from project_updates;")"
denied "le chef ne peut pas publier (pas de délégation)" "$(as $A2 "update project_updates set is_published=true, visibility='client' where id='f0000000-0000-0000-0000-000000000001';")"
denied "le chef ne peut pas publier via la fonction" "$(as $A2 "select public.set_publication('project_updates','f0000000-0000-0000-0000-000000000001',true);")"
allowed "le patron publie" "$(as $A1 "select 'ok' from (select public.set_publication('project_updates','f0000000-0000-0000-0000-000000000001',true)) x;")"
eq "le client voit 1 mise à jour (publiée)" "1" "$(as $D1 "select count(*) from project_updates;")"
eq "le client 2 ne voit pas les mises à jour de P1" "0" "$(as $D2 "select count(*) from project_updates;")"
eq "progression publiée visible dans la vue" "40" "$(as $D1 "select progress from client_published_projects;")"
eq "le client a été notifié de la publication" "1" "$(as $D1 "select count(*) from client_notifications;")"
denied "le client ne peut pas dépublier / modifier" "$(as $D1 "update project_updates set title='piraté';")"
sup "update organizations set settings = coalesce(settings,'{}'::jsonb) || '{\"chef_can_publish\": true}' where id='$OA';" >/dev/null
allowed "avec délégation, le chef peut publier sur SON chantier" "$(as $A2 "select 'ok' from (select public.set_publication('project_updates','f0000000-0000-0000-0000-000000000002',true)) x;")"
denied "même délégué, le chef ne publie pas sur P2" "$(as $A2 "insert into project_updates(organization_id,project_id,title,is_published,visibility,author_id) values ('$OA','$P2','x',true,'client','$A2');")"
sup "update organizations set settings = settings - 'chef_can_publish' where id='$OA';" >/dev/null

echo "   — suggestions"
S1=$(as $D1 "select public.submit_client_suggestion('$P1','suggestion','design','Ajouter une fenêtre','Côté salon');" | tail -1)
echo "$S1" | grep -qE '^[0-9a-f-]{36}$' && ok "le client soumet une suggestion" || ko "soumission" "$S1"
denied "le client ne peut pas soumettre sur un autre chantier" "$(as $D1 "select public.submit_client_suggestion('$P2','suggestion',null,'Titre valide','x');")"
denied "type invalide refusé" "$(as $D1 "select public.submit_client_suggestion('$P1','ordre',null,'Titre valide','x');")"
denied "pièce jointe hors de son dossier refusée" "$(as $D1 "select public.submit_client_suggestion('$P1','avis',null,'Titre valide','x','$OA/$P1/client-suggestions/$D2/a.png');")"
denied "insertion directe dans la table refusée (fausse décision)" "$(as $D1 "insert into client_suggestions(organization_id,project_id,author_id,title,status,decision_patron) values ('$OA','$P1','$D1','Faux','acceptee','acceptee');")"
eq "lecture directe de la table : 0 ligne (notes internes inaccessibles)" "0" "$(as $D1 "select count(*) from client_suggestions;")"
eq "le client lit sa suggestion via la vue" "1" "$(as $D1 "select count(*) from client_my_suggestions;")"
eq "le client 2 ne voit pas celle du client 1" "0" "$(as $D2 "select count(*) from client_my_suggestions;")"
denied "le client ne peut pas modifier sa suggestion" "$(as $D1 "update client_suggestions set status='acceptee';")"
eq "le chef de P1 voit la suggestion" "1" "$(as $A2 "select count(*) from client_suggestions;")"
eq "le chef de P1 est notifié" "1" "$(as $A2 "select count(*) from notifications where type='client_suggestion';")"
eq "l'autre chef (P2) ne voit pas la suggestion de P1" "0" "$(as $A3 "select count(*) from client_suggestions;")"
denied "un chef étranger ne peut pas répondre" "$(as $A3 "select public.chef_respond_suggestion('$S1','x','y',false);")"
allowed "le chef répond au client" "$(as $A2 "select 'ok' from (select public.chef_respond_suggestion('$S1','note interne chef','Nous étudions votre demande',false)) x;")"
denied "le chef ne peut pas décider" "$(as $A2 "select public.patron_decide_suggestion('$S1','acceptee',null,null);")"
allowed "le chef transmet au patron" "$(as $A2 "select 'ok' from (select public.chef_respond_suggestion('$S1',null,null,true)) x;")"
denied "refus sans motif impossible" "$(as $A1 "select public.patron_decide_suggestion('$S1','refusee','',null);")"
allowed "le patron accepte" "$(as $A1 "select 'ok' from (select public.patron_decide_suggestion('$S1','acceptee',null,'Accepté, nous planifions les travaux')) x;")"
eq "le client voit la décision" "acceptee" "$(as $D1 "select decision_patron from client_my_suggestions;")"
eq "le client voit la réponse destinée au client" "Accepté, nous planifions les travaux" "$(as $D1 "select response_to_client from client_my_suggestions;")"
eq "la vue client n'expose pas les notes du chef" "0" "$(as $D1 "select count(*) from information_schema.columns where table_name='client_my_suggestions' and column_name in ('internal_notes','response_by_chef');")"
eq "journal d'événements visible (sans note interne)" "0" "$(as $D1 "select count(*) from information_schema.columns where table_name='client_my_suggestion_events' and column_name='internal_note';")"
eq "la suggestion n'a pas modifié le chantier" "1000000.00" "$(sup "select budget_total from projects where id='$P1';")"

echo "   — révocation"
LINK=$(sup "select id from project_clients where user_id='$D1';")
denied "un chef ne peut pas révoquer" "$(as $A2 "select public.revoke_client_access('$LINK');")"
allowed "le patron révoque l'accès" "$(as $A1 "select 'ok' from (select public.revoke_client_access('$LINK')) x;")"
eq "après révocation : plus aucun chantier" "0" "$(as $D1 "select count(*) from client_published_projects;")"
eq "après révocation : plus de mises à jour" "0" "$(as $D1 "select count(*) from project_updates;")"
denied "après révocation : plus de suggestion possible" "$(as $D1 "select public.submit_client_suggestion('$P1','avis',null,'Titre valide','x');")"

echo "11. Intégrité des tenants et assignations"
denied "une tâche ne peut pas être confiée à un client" "$(as $A1 "insert into tasks(organization_id,project_id,title,created_by,assignee_id) values ('$OA','$P1','t','$A1','$D2');")"
denied "une tâche P2 ne peut pas être confiée au chef de P1" "$(as $A1 "insert into tasks(organization_id,project_id,title,created_by,assignee_id) values ('$OA','$P2','t','$A1','$A2');")"
allowed "une tâche P1 peut être confiée au chef de P1" "$(as $A1 "insert into tasks(organization_id,project_id,title,created_by,assignee_id) values ('$OA','$P1','t ok','$A1','$A2');")"
denied "chantier d'une autre entreprise refusé dans une ligne de A" "$(as $A1 "insert into tasks(organization_id,project_id,title,created_by) values ('$OA','b0000000-0000-0000-0000-0000000000f1','t','$A1');")"

echo "12. Storage (politiques)"
sup "insert into project_media(id,organization_id,project_id,file_path,is_published,visibility) values ('f1000000-0000-0000-0000-000000000001','$OA','$P1','$OA/$P1/photos/ok.jpg',true,'client'),('f1000000-0000-0000-0000-000000000002','$OA','$P1','$OA/$P1/photos/prive.jpg',false,'internal');" >/dev/null
sacc() { as $1 "select public.storage_object_access('$2', $3);" | tail -1; }
LNK2=$(sup "select id from project_clients where user_id='$D2';")
eq "chef P1 lit une photo de P1" "t" "$(sacc $A2 "$OA/$P1/photos/prive.jpg" false)"
eq "chef P1 ne lit pas un fichier de P2" "f" "$(sacc $A2 "$OA/$P2/photos/x.jpg" false)"
eq "patron B ne lit pas un fichier de A" "f" "$(sacc $B1 "$OA/$P1/photos/ok.jpg" false)"
sup "update project_clients set status='active' where id='$LINK';" >/dev/null
eq "client D1 lit la photo publiée" "t" "$(sacc $D1 "$OA/$P1/photos/ok.jpg" false)"
eq "client D1 ne lit pas la photo non publiée" "f" "$(sacc $D1 "$OA/$P1/photos/prive.jpg" false)"
eq "client D1 ne lit pas un fichier de P2" "f" "$(sacc $D1 "$OA/$P2/photos/x.jpg" false)"
eq "client D1 ne peut pas écrire en dehors de son dossier" "f" "$(sacc $D1 "$OA/$P1/photos/hack.jpg" true)"
eq "client D1 peut déposer dans son dossier de pièces jointes" "t" "$(sacc $D1 "$OA/$P1/client-suggestions/$D1/p.jpg" true)"
eq "client D1 ne dépose pas dans le dossier d'un autre client" "f" "$(sacc $D1 "$OA/$P1/client-suggestions/$D2/p.jpg" true)"
eq "traversée de chemin refusée" "f" "$(sacc $A1 "$OA/$P1/../$P2/x.jpg" false)"
eq "chemin invalide refusé" "f" "$(sacc $A1 "n-importe-quoi" false)"
eq "bucket privé, limité à 10 Mo" "false|10485760" "$(sup "select public::text||'|'||file_size_limit from storage.buckets where id='buildtrack-files';")"
sup "update project_clients set status='revoked' where id='$LINK';" >/dev/null


echo; echo "RÉSULTAT : $PASS réussis, $FAIL échoués"
