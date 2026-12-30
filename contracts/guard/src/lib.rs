#![no_std]
//! Median of several SEP-40 oracles. Fails closed. No admin key: config is fixed at deploy.
use soroban_sdk::{contract, contractclient, contracterror, contractimpl, contracttype, Address, Env, Symbol, Vec};

pub const DECIMALS: u32 = 14;

#[contracttype]
#[derive(Clone)]
pub enum Asset { Stellar(Address), Other(Symbol) }

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct PriceData { pub price: i128, pub timestamp: u64 }

#[contractclient(name = "OracleClient")]
pub trait Oracle {
    fn decimals(env: Env) -> u32;
    fn lastprice(env: Env, asset: Asset) -> Option<PriceData>;
}

#[contracttype]
#[derive(Clone)]
pub struct Config { pub sources: Vec<Address>, pub max_age: u64, pub max_deviation_bps: u32, pub min_sources: u32 }

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Error { NotEnoughPrices = 1, Divergence = 2 }

#[contract]
pub struct PriceGuard;

#[contractimpl]
impl PriceGuard {
    pub fn __constructor(env: Env, sources: Vec<Address>, max_age: u64, max_deviation_bps: u32, min_sources: u32) {
        // A repeated source would get two votes in the median.
        for (i, s) in sources.iter().enumerate() {
            assert!(sources.first_index_of(&s) == Some(i as u32), "duplicate source");
        }
        assert!(sources.len() <= 5, "too many sources");
        assert!(min_sources >= 2 && min_sources <= sources.len(), "bad min_sources");
        assert!(max_age > 0 && max_deviation_bps > 0, "bad limits");
        env.storage().instance().set(&(), &Config { sources, max_age, max_deviation_bps, min_sources });
    }

    pub fn config(env: Env) -> Config {
        env.storage().instance().get(&()).unwrap()
    }

    /// Median of the fresh prices; the timestamp is the oldest one used.
    pub fn price(env: Env, asset: Asset) -> Result<PriceData, Error> {
        let cfg = Self::config(env.clone());
        let now = env.ledger().timestamp();
        let mut sorted: Vec<i128> = Vec::new(&env);
        let mut oldest = u64::MAX;
        for source in cfg.sources.iter() {
            // A broken source is skipped, never allowed to halt the rest.
            let Some((price, at)) = read(&env, &source, &asset) else { continue };
            if at > now || now - at > cfg.max_age { continue; }
            let i = sorted.binary_search(price).unwrap_or_else(|i| i);
            sorted.insert(i, price);
            oldest = oldest.min(at);
        }
        let n = sorted.len();
        if n < cfg.min_sources { return Err(Error::NotEnoughPrices); }
        let (low, high) = (sorted.get_unchecked((n - 1) / 2), sorted.get_unchecked(n / 2));
        let median = low + (high - low) / 2;
        // One fresh price far from the median means the truth is unknown.
        for p in sorted.iter() {
            let ok = match ((p - median).abs().checked_mul(10_000), median.checked_mul(cfg.max_deviation_bps as i128)) {
                (Some(diff), Some(limit)) => diff <= limit,
                _ => false,
            };
            if !ok { return Err(Error::Divergence); }
        }
        Ok(PriceData { price: median, timestamp: oldest })
    }
}

/// A positive price rescaled to `DECIMALS`, or None if the source is unusable.
fn read(env: &Env, source: &Address, asset: &Asset) -> Option<(i128, u64)> {
    let oracle = OracleClient::new(env, source);
    let data = oracle.try_lastprice(asset).ok()?.ok()??;
    let decimals = oracle.try_decimals().ok()?.ok()?;
    let factor = 10i128.checked_pow(decimals.abs_diff(DECIMALS))?;
    let price = if decimals <= DECIMALS { data.price.checked_mul(factor)? } else { data.price / factor };
    (price > 0).then_some((price, data.timestamp))
}

#[cfg(test)]
mod test;
