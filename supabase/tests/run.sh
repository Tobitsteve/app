#!/usr/bin/env bash
# Rejoue TOUTES les migrations sur une base PostgreSQL jetable (imitant Supabase) puis lance la batterie
# de tests d'isolation (chef/chantier, entreprise/entreprise, client, invitations, storage).
# Usage : sudo bash supabase/tests/run.sh      (PostgreSQL 16 installé, serveur démarré)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; MIG="$HERE/../migrations"
cp "$HERE/stub_supabase.sql" /tmp/stub.sql; cp "$HERE/fixture.sql" /tmp/fixture.sql; cp "$HERE/helpers.sh" /tmp/h.sh
. /tmp/h.sh
su postgres -c "psql -q -c 'drop database if exists bt' -c 'create database bt'" 
su postgres -c "psql -q -d bt -f /tmp/stub.sql" >/dev/null 2>&1 || true
for f in 001_initial_schema 002_rls_policies 003_indexes 004_functions_triggers 006_client_role_and_space 007_client_rpc_and_storage 008_security_hardening_and_client_space; do
  echo "→ migration $f"; su postgres -c "psql -X -q -d bt -v ON_ERROR_STOP=1 -c 'set client_min_messages=warning' -f $MIG/$f.sql"
done
sup "insert into auth.users(id,email) values ('$A1','patron-a@test.cm'),('$A2','chef-a1@test.cm'),('$A3','chef-a2@test.cm'),('$B1','patron-b@test.cm'),('$C1','newuser@test.cm');"
sup "$(cat /tmp/fixture.sql)" >/dev/null
sup "insert into materials(id,organization_id,name,unit,created_by) values ('e0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','Ciment','sac','$A1');"
out="$(bash "$HERE/security_isolation.sh" 2>&1)"; echo "$out" | grep -E "❌|RÉSULTAT" || true
echo "$out" | grep -q "0 échoués" || { echo "ÉCHEC des tests de sécurité"; exit 1; }
