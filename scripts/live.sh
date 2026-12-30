#!/usr/bin/env bash
# Guard over the live Reflector testnet feed. Usage: scripts/live.sh <identity> [SYMBOL]
set -euo pipefail
cd "$(dirname "$0")/.."
S=${1:?identity name}; SYM=${2:-XLM}; N="--source $S --network testnet"
REFLECTOR=CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63
ASSET="{\"Other\":\"$SYM\"}"
stellar contract build
W=target/wasm32v1-none/release
echo "== Reflector $SYM"
LIVE=$(stellar contract invoke --id $REFLECTOR $N -- lastprice --asset "$ASSET")
echo "$LIVE"
P=$(echo "$LIVE" | sed -n 's/.*"price":"\{0,1\}\([0-9]*\).*/\1/p')
[ -n "$P" ] || { echo "no live price for $SYM" >&2; exit 1; }
# Second source is a MOCK seeded from Reflector: it is not independent market data.
REF=$(stellar contract deploy --wasm $W/mock_oracle.wasm $N -- --decimals 14)
stellar contract invoke --id $REF $N -- set --price $P --timestamp $(($(date +%s) - 10))
GUARD=$(stellar contract deploy --wasm $W/guard.wasm $N -- --sources "[\"$REFLECTOR\",\"$REF\"]" --max_age 900 --max_deviation_bps 200 --min_sources 2)
echo "== guarded price"
stellar contract invoke --id $GUARD $N --send=yes -- price --asset "$ASSET"
echo "LIVE_GUARD=$GUARD REFERENCE_MOCK=$REF" | tee deployed-live.txt
