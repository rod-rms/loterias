import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

// UI-COS-001 at 360 px: the star beside the wallet title for every level, by tap and by keyboard.
test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });

type Mod = "lotofacil" | "megasena";
const TICKET_SIZE: Record<Mod, number> = { lotofacil: 15, megasena: 6 };
const UNIVERSE: Record<Mod, number> = { lotofacil: 25, megasena: 60 };
const SHOTS = process.env.STAR_SHOTS_DIR;

function latestDraw(modality: Mod) {
  const raw = JSON.parse(readFileSync(path.join(process.cwd(), `public/data/${modality}/results.json`), "utf8"));
  const draw = raw.draws.find((d: { contest: number }) => d.contest === raw.latestContest) as { contest: number; numbers: number[] };
  return draw;
}

/** One ticket with exactly `hits` numbers from the draw (the rest from numbers that were not drawn). */
function ticketWithHits(modality: Mod, numbers: number[], hits: number): number[] {
  const rest = Array.from({ length: UNIVERSE[modality] }, (_, i) => i + 1).filter((n) => !numbers.includes(n));
  return [...numbers.slice(0, hits), ...rest.slice(0, TICKET_SIZE[modality] - hits)].sort((a, b) => a - b);
}

async function seedWallet(page: Page, modality: Mod, contest: number, tickets: number[][]) {
  await page.goto("/carteiras");
  await page.evaluate(
    async ({ modality, contest, tickets }) => {
      const open = indexedDB.open("loterias-db");
      const dbh: IDBDatabase = await new Promise((res, rej) => {
        open.onsuccess = () => res(open.result);
        open.onerror = () => rej(open.error);
      });
      await new Promise<void>((res, rej) => {
        const tx = dbh.transaction("portfolios", "readwrite");
        tx.objectStore("portfolios").clear();
        tx.objectStore("portfolios").put({
          schemaVersion: 1,
          id: "e2e-star",
          modality,
          contest,
          strategyId: `${modality}.uniform_random`,
          strategyVersion: "1",
          engineVersion: "1",
          createdAt: new Date().toISOString(),
          price: { ticketCostBRL: 3, referenceDate: "2026-12-01", source: "test" },
          seed: "e2e",
          parameters: {},
          tickets,
          metrics: {},
          audit: {},
          markedAsBet: false,
        });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      dbh.close();
    },
    { modality, contest, tickets },
  );
  await page.reload();
}

const CASES: Array<[Mod, number, string]> = [
  ["lotofacil", 11, "bronze"],
  ["lotofacil", 12, "bronze"],
  ["lotofacil", 13, "silver"],
  ["lotofacil", 14, "silver"],
  ["lotofacil", 15, "gold"],
  ["megasena", 4, "bronze"],
  ["megasena", 5, "silver"],
  ["megasena", 6, "gold"],
];

for (const [modality, hits, metal] of CASES) {
  test(`${modality}: best game with ${hits} hits shows the ${metal} star (360 px, tap)`, async ({ page }) => {
    const draw = latestDraw(modality);
    await seedWallet(page, modality, draw.contest, [ticketWithHits(modality, draw.numbers, hits), ticketWithHits(modality, draw.numbers, Math.max(0, hits - 2))]);
    await page.getByRole("button", { name: "Abrir" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Detalhes dos jogos salvos" });
    await dialog.getByRole("button", { name: "Conferir resultado" }).click();
    await expect(dialog.getByText(/Conferido em/)).toBeVisible();
    const star = dialog.getByRole("button", { name: `Melhor jogo: ${hits} acertos` });
    await expect(star).toBeVisible();
    await expect(dialog.getByTestId("best-hit-star")).toHaveAttribute("data-metal", metal);
    // Also on the (collapsed) card in the list, so the wallet's result is visible without opening it.
    await expect(page.getByTestId("saved-card").getByTestId("best-hit-star")).toHaveAttribute("data-metal", metal);
    await star.tap();
    await expect(dialog.getByRole("tooltip")).toContainText(`Melhor jogo da carteira: ${hits} acertos`);
    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    expect(noOverflow).toBe(true);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `star-${modality}-${hits}.png`) });
  });
}

test("no star when the best game is below prize level; star reachable and closable by keyboard", async ({ page }) => {
  const draw = latestDraw("lotofacil");
  await seedWallet(page, "lotofacil", draw.contest, [ticketWithHits("lotofacil", draw.numbers, 10)]);
  await page.getByRole("button", { name: "Abrir" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Detalhes dos jogos salvos" });
  await dialog.getByRole("button", { name: "Conferir resultado" }).click();
  await expect(dialog.getByText(/Conferido em/)).toBeVisible();
  await expect(dialog.getByTestId("best-hit-star")).toHaveCount(0);

  await seedWallet(page, "lotofacil", draw.contest, [ticketWithHits("lotofacil", draw.numbers, 12)]);
  await page.getByRole("button", { name: "Abrir" }).first().click();
  await dialog.getByRole("button", { name: "Conferir resultado" }).click();
  const star = dialog.getByRole("button", { name: "Melhor jogo: 12 acertos" });
  await star.focus();
  await expect(dialog.getByRole("tooltip")).toContainText("Melhor jogo da carteira: 12 acertos");
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("tooltip")).toHaveCount(0);
});
