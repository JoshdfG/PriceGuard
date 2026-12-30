"use client";
import { useState } from "react";
import Ring from "@/components/Ring";
import { STEPS, type Result } from "@/lib/guard";

type State = { busy?: boolean; result?: Result; error?: string };

export default function Demo() {
  const [states, setStates] = useState<State[]>(STEPS.map(() => ({})));
  const done = states.filter((s) => s.result).length;
  const busy = states.some((s) => s.busy);

  async function run(i: number) {
    const set = (next: State) =>
      setStates((all) => all.map((s, n) => (n === i ? next : s)));
    set({ busy: true });
    try {
      set({ result: await STEPS[i][3]() });
    } catch (e) {
      set({ error: (e as Error).message.split("\n")[0] });
    }
  }

  return (
    <main>
      <header>
        <div>
          <h1>Break the price guard.</h1>
          <p>
            Six steps on Stellar testnet, signed by a throwaway account in your
            browser. No wallet or install needed.
          </p>
        </div>
        <div>
          <Ring lit={done * 8} label={`${done}/6`} sub="steps done" />
        </div>
      </header>
      <ol>
        {STEPS.map(([title, text, label], i) => {
          const { busy: working, result, error } = states[i];
          return (
            <li key={title} className={result ? "done" : error ? "fail" : ""}>
              <b>{i + 1}</b>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
              <button
                disabled={busy || !!result || (i > 0 && !states[i - 1].result)}
                onClick={() => run(i)}
              >
                {label}
              </button>
              <output aria-live="polite">
                {working ? "Working…" : (error ?? result?.text)}
                {result?.id && (
                  <>
                    {"\n"}
                    <a
                      target="_blank"
                      rel="noopener"
                      href={`https://stellar.expert/explorer/testnet/${result.kind}/${result.id}`}
                    >
                      {result.id}
                    </a>
                  </>
                )}
              </output>
            </li>
          );
        })}
      </ol>
      <p>
        <a href="/demo">Start over</a>
      </p>
    </main>
  );
}
