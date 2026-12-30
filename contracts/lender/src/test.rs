use super::*;
use guard::PriceGuard;
use mock_oracle::{MockOracle, MockOracleClient};
use soroban_sdk::{symbol_short, vec};

#[test]
fn lends_on_agreed_price_and_stops_on_disagreement() {
    let env = Env::default();
    let price: i128 = 10_000_000_000_000;
    let [a, b] = [(); 2].map(|_| {
        let id = env.register(MockOracle, (14u32,));
        MockOracleClient::new(&env, &id).set(&price, &0);
        id
    });
    let g = env.register(PriceGuard, (vec![&env, a, b.clone()], 300u64, 200u32, 2u32));
    let lender = LenderClient::new(&env, &env.register(Lender, (g,)));
    let xlm = Asset::Other(symbol_short!("XLM"));

    assert_eq!(lender.max_borrow(&xlm, &1_000_000_000), 50_000_000);

    MockOracleClient::new(&env, &b).set(&(price * 3), &0);
    assert!(lender.try_max_borrow(&xlm, &1_000_000_000).is_err());
}
