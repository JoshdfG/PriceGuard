import * as S from "@stellar/stellar-sdk";

const REFLECTOR = "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63";
const GUARD_WASM = "75a3a39e9822b9cd75f283fc4c399bb859557206a77afc7300f3f805c6a96f35";
const MOCK_WASM = "49c69ee96669cc8207d71378a2c02276dc682d2880116de13271b18fa5d503a6";
const server = new S.rpc.Server("https://soroban-testnet.stellar.org");
const passphrase = S.Networks.TESTNET;
let key: S.Keypair;
let price: bigint, mock: string, guard: string;

const val = (v: unknown, type: "u32" | "u64" | "i128") => S.nativeToScVal(v, { type });
const addr = (a: string) => new S.Address(a).toScVal();
const asset = () => S.xdr.ScVal.scvVec([S.xdr.ScVal.scvSymbol("Other"), S.xdr.ScVal.scvSymbol("XLM")]);
const usd = (p: unknown) => "$" + (Number(p) / 1e14).toFixed(6);
export type Result = { text: string; kind?: "account" | "contract" | "tx"; id?: string };

async function build(op: S.xdr.Operation) {
  const account = await server.getAccount(key.publicKey());
  return new S.TransactionBuilder(account, { fee: "1000000", networkPassphrase: passphrase }).addOperation(op).setTimeout(60).build();
}
async function read(id: string, method: string, ...args: S.xdr.ScVal[]) {
  const sim = await server.simulateTransaction(await build(new S.Contract(id).call(method, ...args)));
  if (S.rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  return S.scValToNative(sim.result!.retval);
}
async function send(op: S.xdr.Operation) {
  const tx = await server.prepareTransaction(await build(op));
  tx.sign(key);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING") throw new Error("Testnet did not accept the transaction: " + sent.status);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== "SUCCESS") throw new Error("Transaction " + done.status + ": " + sent.hash);
  return { hash: sent.hash, value: done.returnValue && S.scValToNative(done.returnValue) };
}
const deploy = async (wasm: string, constructorArgs: S.xdr.ScVal[]): Promise<string> => (await send(S.Operation.createCustomContract({
  address: new S.Address(key.publicKey()), wasmHash: Uint8Array.from(wasm.match(/../g)!, (h) => parseInt(h, 16)), constructorArgs }))).value;
const setMock = (p: bigint) => send(new S.Contract(mock).call("set", val(p, "i128"), val(Math.floor(Date.now() / 1000) - 10, "u64")));

export type Step = [string, string, string, () => Promise<Result>];

export const STEPS: Step[] = [
  ["Get a testnet account", "Created in this tab and funded by Friendbot.", "Create account", async () => {
    key = S.Keypair.random();
    const r = await fetch("https://friendbot.stellar.org?addr=" + key.publicKey());
    if (!r.ok) throw new Error("Friendbot could not fund the account. Try again in a minute.");
    return { text: "Funded", kind: "account", id: key.publicKey() };
  }],
  ["Read the live feed", "XLM in US dollars, from Reflector's testnet oracle.", "Read price", async () => {
    const data = await read(REFLECTOR, "lastprice", asset());
    if (!data) throw new Error("Reflector returned no price. Try again shortly.");
    price = data.price;
    return { text: "Reflector says " + usd(price) };
  }],
  ["Deploy a reference oracle", "A mock you control, seeded with that price. It is not independent market data.", "Deploy mock", async () => {
    mock = await deploy(MOCK_WASM, [val(14, "u32")]);
    await setMock(price);
    return { text: "Mock deployed", kind: "contract", id: mock };
  }],
  ["Deploy your guard", "Both sources must be under 15 minutes old and within 2% of the median.", "Deploy guard", async () => {
    guard = await deploy(GUARD_WASM, [S.xdr.ScVal.scvVec([addr(REFLECTOR), addr(mock)]), val(900, "u64"), val(200, "u32"), val(2, "u32")]);
    return { text: "Guard deployed", kind: "contract", id: guard };
  }],
  ["Fetch a guarded price", "A real transaction through your guard.", "Fetch price", async () => {
    const r = await send(new S.Contract(guard).call("price", asset()));
    return { text: `Accepted ${usd((r.value as { price: bigint }).price)}`, kind: "tx", id: r.hash };
  }],
  ["Attack it", "Triple the mock's price, then ask the guard again.", "Manipulate price", async () => {
    await setMock(price * 3n);
    try { await read(guard, "price", asset()); }
    catch (err) {
      const e = err as Error;
      if (e.message.includes("Error(Contract, #2)")) return { text: "Refused: the sources disagree (error #2). No price was returned." };
      if (e.message.includes("Error(Contract, #1)")) return { text: "Refused: a price has gone stale (error #1). Start over for fresh data." };
      throw e;
    }
    throw new Error("The guard accepted the price. This should not happen.");
  }],
];

