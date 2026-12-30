#![no_std]
//! DEMO AND TESTS ONLY: anyone can set the price.
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Env, Symbol, Val};

#[contracttype]
#[derive(Clone)]
pub struct PriceData { pub price: i128, pub timestamp: u64 }

#[contract]
pub struct MockOracle;

#[contractimpl]
impl MockOracle {
    pub fn __constructor(env: Env, decimals: u32) {
        env.storage().instance().set(&symbol_short!("dec"), &decimals);
    }
    pub fn set(env: Env, price: i128, timestamp: u64) {
        env.storage().instance().set(&symbol_short!("last"), &PriceData { price, timestamp });
    }
    pub fn decimals(env: Env) -> u32 {
        env.storage().instance().get::<Symbol, u32>(&symbol_short!("dec")).unwrap()
    }
    pub fn lastprice(env: Env, _asset: Val) -> Option<PriceData> {
        env.storage().instance().get(&symbol_short!("last"))
    }
}
