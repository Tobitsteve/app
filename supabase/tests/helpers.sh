as() { local sub="$1"; shift; printf "%s\n" "set role authenticated;" "select set_config('request.jwt.claim.sub','$sub',false) \\gset" "$*" | su postgres -c "psql -X -t -A -d bt" 2>&1 | grep -v -E '^$|^SET$'; }
sup() { printf "%s\n" "$*" | su postgres -c "psql -X -q -t -A -d bt -v ON_ERROR_STOP=1" 2>&1; }
A1=00000000-0000-0000-0000-0000000000a1; A2=00000000-0000-0000-0000-0000000000a2; A3=00000000-0000-0000-0000-0000000000a3
B1=00000000-0000-0000-0000-0000000000b1; C1=00000000-0000-0000-0000-0000000000c1
