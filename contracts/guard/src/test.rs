use super::*;
use mock_oracle::{MockOracle, MockOracleClient};
use soroban_sdk::{symbol_short, testutils::Ledger, vec};

const NOW: u64 = 10_000;
const E14: i128 = 100_000_000_000_000;

/// Three oracles given as (price, age in seconds, decimals).
fn run(feeds: [(i128, u64, u32); 3]) -> Result<PriceData, Error> {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let [a, b, c] = feeds.map(|(price, age, decimals)| {
        let id = env.register(MockOracle, (decimals,));
        MockOracleClient::new(&env, &id).set(&price, &(NOW - age));
        id
    });
    let guard = env.register(PriceGuard, (vec![&env, a, b, c], 300u64, 200u32, 2u32));
    PriceGuardClient::new(&env, &guard)
        .try_price(&Asset::Other(symbol_short!("XLM")))
        .map(|ok| ok.unwrap())
        .map_err(|e| e.unwrap())
}

#[test]
fn takes_median_and_oldest_time() {
    let r = run([(E14, 10, 14), (E14 * 101 / 100, 60, 14), (E14 * 99 / 100, 5, 14)]);
    assert_eq!(r, Ok(PriceData { price: E14, timestamp: NOW - 60 }));
}

#[test]
fn normalizes_decimals() {
    assert_eq!(run([(E14, 0, 14), (10_000_000, 0, 7), (E14 * 10_000, 0, 18)]).unwrap().price, E14);
}

#[test]
fn drops_stale_and_zero_prices() {
    assert_eq!(run([(E14, 0, 14), (E14, 0, 14), (E14 * 9, 301, 14)]).unwrap().price, E14);
    assert_eq!(run([(E14, 0, 14), (0, 0, 14), (E14, 301, 14)]), Err(Error::NotEnoughPrices));
}

#[test]
fn refuses_a_wild_price() {
    assert_eq!(run([(E14, 0, 14), (E14, 0, 14), (E14 * 2, 0, 14)]), Err(Error::Divergence));
}
