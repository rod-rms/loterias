import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { AppShell } from "../../src/app/layout/AppShell";
import { ModalityRegistryProvider } from "../../src/shared/lib/modalityRegistry";
import type { GameConfig } from "../../src/shared/types";

vi.mock("../../src/shared/lib/dataLoaders", () => ({
  loadDataset: () => Promise.resolve({ latestContest: 100, draws: [], source: "test", importedAt: "2026-01-01T00:00:00.000Z" }),
  loadDataStatus: () => Promise.resolve(null),
  loadGameConfig: () => Promise.reject(new Error("not used")),
}));

/**
 * Regression: crossing the 1024 px breakpoint (browser zoom 200% on a 1920 px screen = 960 CSS px) used to swap the
 * parent of the page, unmounting it and losing everything not yet saved (e.g. the generated games). The page subtree
 * must keep its DOM node and its state when only the chrome around it changes.
 */

const entry = (id: "lotofacil" | "megasena", displayName: string, order: number): NonNullable<GameConfig["modalities"]>[number] => ({
  id,
  slug: id,
  displayName,
  shortName: displayName,
  enabled: true,
  order,
  sections: ["gerar", "carteiras", "analise", "metodologia"],
  datasetPath: `data/${id}/results.json`,
  officialUrl: "https://loterias.caixa.gov.br/",
  colors: { accent: "#4caf50", accentStrong: "#2e7d32", soft: "#16351f", onAccent: "#ffffff", text: "#9fe0a3" },
});
const config: GameConfig = {
  schemaVersion: 1,
  updatedAt: "2026-11-14",
  lotofacil: { simpleTicketSize: 15, ticketCostBRL: 3.5, source: "t", referenceDate: "2026-09-07", configVersion: "1" },
  megasena: { simpleTicketSize: 6, ticketCostBRL: 6, source: "t", referenceDate: "2026-09-07", configVersion: "1" },
  modalities: [entry("lotofacil", "Lotofácil", 1), entry("megasena", "Mega-Sena", 2)],
};

let desktop = true;
const listeners = new Set<() => void>();
const original = window.matchMedia;

function setViewport(isDesktop: boolean) {
  desktop = isDesktop;
  act(() => listeners.forEach((l) => l()));
}

const mounts = vi.fn();
const unmounts = vi.fn();

function Stateful() {
  const [count, setCount] = useState(0);
  const [text, setText] = useState("");
  useEffect(() => {
    mounts();
    return () => unmounts();
  }, []);
  return (
    <div data-testid="page">
      <button type="button" onClick={() => setCount((c) => c + 1)}>
        contar {count}
      </button>
      <input aria-label="campo" value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

beforeEach(() => {
  desktop = true;
  listeners.clear();
  mounts.mockClear();
  unmounts.mockClear();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return desktop;
    },
    media: query,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  window.matchMedia = original;
});

function renderShell(path = "/lotofacil/gerar") {
  return render(
    <ModalityRegistryProvider preloaded={config}>
      <MemoryRouter initialEntries={[path]}>
        <AppShell>
          <Stateful />
        </AppShell>
      </MemoryRouter>
    </ModalityRegistryProvider>,
  );
}

describe("AppShell — the page survives the 1024 px breakpoint", () => {
  it("keeps the page's DOM node, state and mount effects when the viewport goes desktop → mobile → desktop", () => {
    renderShell();
    const node = screen.getByTestId("page");
    fireEvent.click(screen.getByRole("button", { name: "contar 0" }));
    fireEvent.change(screen.getByLabelText("campo"), { target: { value: "jogos gerados" } });
    expect(screen.getByRole("button", { name: "contar 1" })).toBeInTheDocument();

    setViewport(false);
    expect(screen.getByRole("button", { name: /Trocar modalidade/ })).toBeInTheDocument(); // mobile chrome is really on
    expect(screen.getByTestId("page")).toBe(node);
    expect(screen.getByRole("button", { name: "contar 1" })).toBeInTheDocument();
    expect(screen.getByLabelText("campo")).toHaveValue("jogos gerados");

    setViewport(true);
    expect(screen.queryByRole("button", { name: /Trocar modalidade/ })).toBeNull(); // back on the sidebar
    expect(screen.getByTestId("page")).toBe(node);
    expect(screen.getByRole("button", { name: "contar 1" })).toBeInTheDocument();
    expect(screen.getByLabelText("campo")).toHaveValue("jogos gerados");

    expect(mounts).toHaveBeenCalledTimes(1);
    expect(unmounts).not.toHaveBeenCalled();
  });

  it("starts on mobile and survives mobile → desktop → mobile", () => {
    desktop = false;
    renderShell();
    const node = screen.getByTestId("page");
    fireEvent.click(screen.getByRole("button", { name: "contar 0" }));
    setViewport(true);
    setViewport(false);
    expect(screen.getByTestId("page")).toBe(node);
    expect(screen.getByRole("button", { name: "contar 1" })).toBeInTheDocument();
    expect(mounts).toHaveBeenCalledTimes(1);
    expect(unmounts).not.toHaveBeenCalled();
  });

  it("keeps a single main landmark and a single skip-link target in both layouts", () => {
    renderShell();
    for (const isDesktop of [true, false, true]) {
      setViewport(isDesktop);
      expect(screen.getAllByRole("main")).toHaveLength(1);
      expect(document.querySelectorAll("#main-content")).toHaveLength(1);
      expect(screen.queryAllByTestId("build-id").length).toBeLessThanOrEqual(1);
      expect(screen.queryAllByRole("navigation", { name: "Navegação principal" }).length).toBeLessThanOrEqual(1);
    }
  });
});
