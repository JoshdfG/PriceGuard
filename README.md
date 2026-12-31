# Price Guard

**[Live demo](https://price-guard-nine.vercel.app/demo)** · **[Video](https://www.youtube.com/watch?v=xIgAXAe2a2s)**

A Soroban contract that reads 2–5 SEP-40 price oracles and returns their median.
It returns an error instead of a price when it cannot trust the data. Built for
apps, such as lending, that must never act on a bad price.

| Error                | Meaning                                      |
| -------------------- | -------------------------------------------- |
| `#1 NotEnoughPrices` | Too few sources gave a fresh, positive price |
| `#2 Divergence`      | A fresh price is too far from the median     |

Prices use 14 decimals. Settings are fixed at deploy; there is no admin key.

## Layout

- `contracts/guard`: the product
- `contracts/lender`: example app that borrows against a guarded price
- `contracts/mock-oracle`: **demo and tests only**; anyone can set its price

## Try it in the browser

The app in `web/` (Next.js) has a landing page and a demo that creates a throwaway
testnet account, deploys a guard, reads the live feed, then attacks it.

    cd web && npm install && npm run dev   # open http://localhost:3000/demo

To deploy on Vercel, import the repo and set the root directory to `web`.

### What the six demo steps do

| Step                         | What happens                                             | On chain                                                   |
| ---------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| 1. Get a testnet account     | Your browser creates a key and Friendbot funds it        | Account created                                            |
| 2. Read the live feed        | Reads XLM/USD from Reflector                             | Read only                                                  |
| 3. Deploy a reference oracle | Deploys a **mock** and sets it to Reflector's price      | Two transactions                                           |
| 4. Deploy your guard         | Deploys a new guard over both (900 s, 2%, both required) | Transaction                                                |
| 5. Fetch a guarded price     | Calls `price` on your guard                              | Transaction                                                |
| 6. Attack it                 | Triples the mock's price, then asks again                | Price change is a transaction; the refusal is a simulation |

Check any guard yourself (`me` is your CLI identity):

    stellar contract invoke --id <GUARD> --source me --network testnet -- config
    stellar contract invoke --id <GUARD> --source me --network testnet -- price --asset '{"Other":"XLM"}'

After step 6, `price` returns `Error(Contract, #2)`. About 15 minutes later the data
is stale and it returns `#1`. Both are refusals.

### Testnet evidence

- Demo guard: `CASDJ66SUC4D3EAMPDTKZ2D2765RYZSIXTXC72NUGNIKPLAWW2AVKV4C`
- Its accepted price: [transaction](https://stellar.expert/explorer/testnet/tx/8fadadd0eddc74298df108225f95beefe3bc0d2d2c3ba1547f9b61b3386b8cdc)
- Guard from `live.sh`: `CAC2PIYQV3CFAIPBHYLVVJQZPXMGNE7HN632NNJCWC7M3Z4M3ZDR4ILN`
- Its accepted price: [transaction](https://stellar.expert/explorer/testnet/tx/5afac834208749d2eb0ad255b249caccf084d4eb40d71039b473a46952003386)

## Setup

You need Rust (via rustup), the Stellar CLI (tested with 26.1.0) and bash.

    rustup target add wasm32v1-none
    cargo test
    stellar keys generate me --network testnet --fund   # skip if "me" exists
    ./scripts/deploy.sh me

## What `scripts/deploy.sh` does

| Line                                | What it does                                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `set -euo pipefail`                 | Stop at the first unexpected failure                                                                 |
| `cd "$(dirname "$0")/.."`           | Run from the project root                                                                            |
| `S=${1:?identity name}`             | Take your CLI identity; fail if missing                                                              |
| `N="--source $S --network testnet"` | Flags reused by every command                                                                        |
| `stellar contract build`            | Compile the three contracts to WASM                                                                  |
| `W=target/wasm32v1-none/release`    | Where the WASM files are                                                                             |
| `oracle()`                          | Deploy one mock oracle with 14 decimals                                                              |
| `set_price()`                       | Set a mock's price, dated 10 seconds ago                                                             |
| `price()`                           | Ask the guard for the XLM price, as a submitted transaction                                          |
| `A=$(oracle); ...`                  | Deploy three independent mocks                                                                       |
| `GUARD=...`                         | Deploy the guard: prices at most 600 s old, at most 200 bps (2%) from the median, at least 2 sources |
| `LENDER=...`                        | Deploy the example lender, pointed at the guard                                                      |
| `P=10000000000000`                  | 0.1 at 14 decimals (a demo value, not the market price)                                              |
| `for o in ...`                      | Give all three mocks the same price                                                                  |
| `echo ...; price`                   | Honest case: returns `P`                                                                             |
| `set_price $C $((P * 3))`           | Manipulate one source                                                                                |
| `price \|\| true`                   | Refused with `Error(Contract, #2)`. This is expected                                                 |
| `printf ... \| tee deployed.txt`    | Print and save the contract IDs                                                                      |

The refused call fails in simulation, so it has no transaction hash.

## Live data

    ./scripts/live.sh me        # or: ./scripts/live.sh me BTC

Reads the Reflector testnet CEX/DEX feed
(`CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`) and guards it
against a second source. That second source is a **mock seeded from Reflector**,
so this shows live integration, not two independent feeds.

## Play with it

Run these after the script, in the same folder:

    source <(sed 's/^MOCKS=\(.*\)/MOCKS="\1"/' deployed.txt)
    read -r A B C <<< "$MOCKS"
    N="--source me --network testnet"
    P=10000000000000

    set_price() { stellar contract invoke --id $1 $N -- set --price $2 --timestamp $(($(date +%s) - ${3:-10})); }
    price() { stellar contract invoke --id $GUARD $N -- price --asset '{"Other":"XLM"}'; }
    reset() { for o in $A $B $C; do set_price $o $P; done; }

Start each experiment with `reset`, then `price`.

| Try                     | Command                                    | Expected from `price`      |
| ----------------------- | ------------------------------------------ | -------------------------- |
| Small disagreement (1%) | `set_price $C $((P * 101 / 100))`          | A price                    |
| Manipulation            | `set_price $C $((P * 3))`                  | `#2`                       |
| One stale source        | `set_price $C $P 900`                      | A price from the other two |
| Two stale sources       | `set_price $B $P 900; set_price $C $P 900` | `#1`                       |

The lender follows the guard:

    stellar contract invoke --id $LENDER $N -- max_borrow --asset '{"Other":"XLM"}' --collateral 1000000000

With honest prices it returns `50000000` (half the collateral's value). When the
guard refuses, the call fails.

Prices expire after 10 minutes, so `#1` on an old deployment is correct. Run `reset`.

## Limits

`deploy.sh` uses mocks only; `live.sh` has one live feed and one mock. Sources must implement SEP-40
`lastprice`; others need an adapter. If most sources are wrong in the same way,
the guard cannot tell.
