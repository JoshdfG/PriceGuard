import Link from "next/link";
import Ring from "@/components/Ring";

const ROWS = [
  [
    "Reads several oracles",
    "Two to five sources in Stellar's standard oracle format. The result is their median.",
  ],
  [
    "Refuses old data",
    "Stale, missing or zero prices do not count. Too few left means no price.",
  ],
  [
    "Refuses disagreement",
    "If one fresh price is too far from the median, the guard returns an error.",
  ],
  [
    "Has no admin",
    "Sources and limits are fixed at deployment. Nobody can change them later.",
  ],
];
const PROOF =
  "https://stellar.expert/explorer/testnet/tx/5afac834208749d2eb0ad255b249caccf084d4eb40d71039b473a46952003386";

export default function Home() {
  return (
    <main>
      <header className="hero">
        <div>
          <h1>A wrong price is worse than none.</h1>
          <p>
            Price Guard is a contract for lending and other apps on Stellar. It
            returns a price only when its sources are fresh and agree.
          </p>
          <div className="actions">
            <Link className="cta" href="/demo">
              Try to break it
            </Link>
            <a href={PROOF} target="_blank" rel="noopener">
              See a guarded price on testnet
            </a>
          </div>
        </div>
        <Ring lit={48} label="2%" sub="maximum spread" />
      </header>
      <section className="rows">
        {ROWS.map(([title, text]) => (
          <div key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <p>
        The demo pairs the live Reflector testnet feed with a mock you control.
        It shows how the guard behaves, not two independent markets.
      </p>
    </main>
  );
}
