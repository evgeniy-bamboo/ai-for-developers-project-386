// PROTOTYPE (wayfinder ticket #6): three variants of /admin on the real route, switchable via
// `?variant=A|B|C`. Mock data only; the bar sets what the next event type mutation returns and how
// the lists load.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { PrototypeSwitcher } from "@/components/prototype-switcher.tsx";
import { ControlsContext } from "./admin-prototype/data.tsx";
import {
  type LoadMode,
  loadModes,
  type Scenario,
  scenarios,
  setLoadMode,
} from "./admin-prototype/mock.ts";
import * as A from "./admin-prototype/variant-a.tsx";
import * as B from "./admin-prototype/variant-b.tsx";
import * as C from "./admin-prototype/variant-c.tsx";

const variants = [
  { key: "A", name: A.name, Component: A.VariantA },
  { key: "B", name: B.name, Component: B.VariantB },
  { key: "C", name: C.name, Component: C.VariantC },
];

export function AdminPage() {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [params] = useSearchParams();
  const [scenario, setScenario] = useState<Scenario>("ok");
  const [mode, setMode] = useState<LoadMode>("ok");
  const [log, setLog] = useState<string[]>([]);
  const v = variants.find((x) => x.key === params.get("variant")) ?? variants[0];

  return (
    <QueryClientProvider client={qc}>
      <title>Admin · Call Calendar</title>
      <ControlsContext
        value={{
          scenario,
          consumeScenario: () => setScenario("ok"),
          log: (l) =>
            setLog((old) => [`${new Date().toLocaleTimeString()} ${l}`, ...old].slice(0, 3)),
        }}
      >
        <v.Component key={v.key} />
      </ControlsContext>
      <div className="h-36" />
      <PrototypeSwitcher variants={variants}>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <label className="flex items-center gap-1">
            Next mutation →
            <select
              value={scenario}
              onChange={(e) => setScenario(scenarios.find((s) => s === e.target.value) ?? "ok")}
              className="rounded bg-zinc-800 px-1 py-0.5"
            >
              {scenarios.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Lists →
            <select
              value={mode}
              onChange={(e) => {
                const m = loadModes.find((x) => x === e.target.value) ?? "ok";
                setMode(m);
                setLoadMode(m);
                void qc.resetQueries();
              }}
              className="rounded bg-zinc-800 px-1 py-0.5"
            >
              {loadModes.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        <code className="max-w-xl text-[10px] text-zinc-400">
          {log.length ? log.join(" | ") : "no mutations yet"}
        </code>
      </PrototypeSwitcher>
    </QueryClientProvider>
  );
}
