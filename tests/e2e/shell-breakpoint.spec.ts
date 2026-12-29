import { test, expect, type Page } from "@playwright/test";

/**
 * Crossing the 1024 px breakpoint (browser zoom 200% on a 1920 px screen is 960 CSS px) swaps the chrome around the
 * page. It must not remount the page: generated games, strategy and form values live only in the page's state.
 */

async function generate(page: Page, route: string) {
  await page.goto(route);
  await page.getByRole("button", { name: /Gerar jogos aleatórios/ }).first().click();
  await page.getByRole("button", { name: "Gerar jogos", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Jogos gerados" })).toBeVisible({ timeout: 20000 });
}

for (const [label, route] of [
  ["Lotofácil", "/lotofacil/gerar"],
  ["Mega-Sena", "/megasena/gerar"],
] as const) {
  test(`${label}: generated games and form survive 1280 → 960 → 1280 → 640 → 1280`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await generate(page, route);
    const main = page.locator("main#main-content");
    const before = await main.innerText();
    const firstTicket = await page.getByText(/^J1$/).first().locator("xpath=..").innerText();
    expect(before).toContain("Jogos gerados");

    for (const width of [960, 1280, 640, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      // Wait for the layout to actually switch (the bottom tabs exist only below 1024 px).
      if (width < 1024) await expect(page.getByRole("button", { name: "Mais", exact: true })).toBeVisible();
      else await expect(page.getByRole("button", { name: "Mais", exact: true })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Jogos gerados" })).toBeVisible();
      expect(await main.innerText()).toBe(before);
      expect(await page.getByText(/^J1$/).first().locator("xpath=..").innerText()).toBe(firstTicket);
    }
    await expect(page.locator("main#main-content")).toHaveCount(1);
  });
}
