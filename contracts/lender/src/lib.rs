#![no_std]
//! Example consumer: no borrow limit is ever computed from a refused price.
use soroban_sdk::{contract, contractclient, contractimpl, contracttype, Address, Env, Symbol};

#[contracttype]
#[derive(Clone)]
pub enum Asset { Stellar(Address), Other(Symbol) }

#[contracttype]
#[derive(Clone)]
pub struct PriceData { pub price: i128, pub timestamp: u64 }

#[contractclient(name = "GuardClient")]
pub trait Guard { fn price(env: Env, asset: Asset) -> PriceData; }

#[contract]
pub struct Lender;

#[contractimpl]
impl Lender {
    pub fn __constructor(env: Env, guard: Address) {
        env.storage().instance().set(&(), &guard);
    }
    /// Half the collateral value. Traps whenever the guard refuses a price.
    pub fn max_borrow(env: Env, asset: Asset, collateral: i128) -> i128 {
        assert!(collateral >= 0, "negative collateral");
        let guard: Address = env.storage().instance().get(&()).unwrap();
        let p = GuardClient::new(&env, &guard).price(&asset);
        collateral.checked_mul(p.price).expect("overflow") / 100_000_000_000_000 / 2
    }
}

#[cfg(test)]
mod test;
