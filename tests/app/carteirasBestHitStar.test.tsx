import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { db } from "../../src/shared/lib/db";
import { savePortfolio } from "../../src/shared/lib/portfolioStore";
import type { SavedPortfolio } from "../../src/shared/types";

vi.mock("../../src/shared/lib/dataLoaders", async () => {
  const actual = await vi.importActual<typeof import("../../src/shared/lib/dataLoaders")>("../../src/shared/lib/dataLoaders");
  return {
    ...actual,
    loadDataset: vi.fn().mockResolvedValue({
      schemaVersion: 1,
      modality: "megasena",
      source: "test",
      importedAt: "2026-09-08T00:00:00.000Z",
      latestContest: 100,
      draws: [{ contest: 100, drawDate: "2026-09-08", numbers: [1, 2, 3, 4, 5, 6] }],
    }),
  };
});

import { CarteirasPage } from "../../src/app/pages/CarteirasPage";

function makePortfolio(id: string, tickets: number[][]): SavedPortfolio {
  return {
    schemaVersion: 1,
    id,
    modality: "megasena",
    contest: 100,
    strategyId: "megasena.uniform_random",
    strategyVersion: "1",
    engineVersion: "1",
    createdAt: "2026-09-08T00:00:00.000Z",
    price: { ticketCostBRL: 5, referenceDate: "2026-09-08", source: "test" },
    seed: "seed-1",
    parameters: {},
    tickets,
    metrics: {},
    audit: {},
    markedAsBet: false,
  };
}

async function openAndCheck() {
  render(
    <MemoryRouter>
      <CarteirasPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Abrir" }));
  fireEvent.click(screen.getByRole("button", { name: "Conferir resultado" }));
  await screen.findByText(/Conferido em/);
}

describe("CarteirasPage — best-hit star beside the wallet title (UI-COS-001)", () => {
  beforeEach(async () => {
    await db.portfolios.clear();
  });

  it("shows the star for the wallet's best game when it is at prize level", async () => {
    await savePortfolio(makePortfolio("p-quina", [[1, 2, 3, 4, 5, 60], [1, 2, 58, 57, 56, 55]]));
    await openAndCheck();
    // Beside the wallet's title in the card (visible while collapsed) and beside "Detalhes: ..." in the open details.
    const stars = screen.getAllByRole("button", { name: "Melhor jogo: 5 acertos" });
    expect(stars).toHaveLength(2);
    const dialog = screen.getByRole("dialog", { name: "Detalhes dos jogos salvos" });
    expect(within(dialog).getByRole("heading", { level: 2 })).toContainElement(within(dialog).getByTestId("best-hit-star"));
    expect(screen.getAllByTestId("best-hit-star").every((el) => el.getAttribute("data-metal") === "silver")).toBe(true);
  });

  it("shows no star when the best game is below prize level", async () => {
    await savePortfolio(makePortfolio("p-low", [[1, 2, 3, 50, 51, 52], [1, 57, 58, 59, 60, 55]]));
    await openAndCheck();
    expect(screen.queryByTestId("best-hit-star")).toBeNull();
    expect(screen.queryByRole("button", { name: /Melhor jogo:/ })).toBeNull();
  });
});
