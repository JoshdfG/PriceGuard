#!/usr/bin/env bash
# Testnet demo. Usage: scripts/deploy.sh <stellar-cli identity>
set -euo pipefail
cd "$(dirname "$0")/.."
S=${1:?identity name}; N="--source $S --network testnet"
stellar contract build
W=target/wasm32v1-none/release
oracle() { stellar contract deploy --wasm $W/mock_oracle.wasm $N -- --decimals 14; }
set_price() { stellar contract invoke --id "$1" $N -- set --price "$2" --timestamp "$(($(date +%s) - 10))"; }
price() { stellar contract invoke --id "$GUARD" $N --send=yes -- price --asset '{"Other":"XLM"}'; }
A=$(oracle); B=$(oracle); C=$(oracle)
GUARD=$(stellar contract deploy --wasm $W/guard.wasm $N -- --sources "[\"$A\",\"$B\",\"$C\"]" --max_age 600 --max_deviation_bps 200 --min_sources 2)
LENDER=$(stellar contract deploy --wasm $W/lender.wasm $N -- --guard "$GUARD")
P=10000000000000
for o in $A $B $C; do set_price $o $P; done
echo "== honest prices"; price
set_price $C $((P * 3))
echo "== manipulated price, expect Error #2"; price || true
printf 'GUARD=%s\nLENDER=%s\nMOCKS=%s %s %s\n' $GUARD $LENDER $A $B $C | tee deployed.txt
