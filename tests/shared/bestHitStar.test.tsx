import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { bestHitStarDescription, bestHitStarLabel, getBestHitStarLevel } from "../../src/shared/lib/bestHitStar";
import { BestHitStar } from "../../src/shared/components/BestHitStar";

describe("getBestHitStarLevel (UI-COS-001)", () => {
  it("Lotofácil: nothing for 0..10, then bronze, bronze+rays, silver, silver+rays, gold", () => {
    for (let hits = 0; hits <= 10; hits += 1) expect(getBestHitStarLevel("lotofacil", hits)).toBeNull();
    expect(getBestHitStarLevel("lotofacil", 11)).toEqual({ metal: "bronze", rays: false });
    expect(getBestHitStarLevel("lotofacil", 12)).toEqual({ metal: "bronze", rays: true });
    expect(getBestHitStarLevel("lotofacil", 13)).toEqual({ metal: "silver", rays: false });
    expect(getBestHitStarLevel("lotofacil", 14)).toEqual({ metal: "silver", rays: true });
    expect(getBestHitStarLevel("lotofacil", 15)).toEqual({ metal: "gold", rays: false });
  });

  it("Mega-Sena: nothing for 0..3, then bronze, silver, gold (no rays)", () => {
    for (let hits = 0; hits <= 3; hits += 1) expect(getBestHitStarLevel("megasena", hits)).toBeNull();
    expect(getBestHitStarLevel("megasena", 4)).toEqual({ metal: "bronze", rays: false });
    expect(getBestHitStarLevel("megasena", 5)).toEqual({ metal: "silver", rays: false });
    expect(getBestHitStarLevel("megasena", 6)).toEqual({ metal: "gold", rays: false });
  });

  it("uses descriptive wording only", () => {
    expect(bestHitStarLabel(12)).toBe("Melhor jogo: 12 acertos");
    expect(bestHitStarDescription(12)).toBe("Melhor jogo da carteira: 12 acertos");
  });
});

describe("BestHitStar", () => {
  it("renders nothing below prize level", () => {
    const a = render(<BestHitStar modality="lotofacil" bestHits={10} />);
    expect(a.container).toBeEmptyDOMElement();
    const b = render(<BestHitStar modality="megasena" bestHits={3} />);
    expect(b.container).toBeEmptyDOMElement();
  });

  it.each([
    ["lotofacil", 11, "bronze", "false"],
    ["lotofacil", 12, "bronze", "true"],
    ["lotofacil", 13, "silver", "false"],
    ["lotofacil", 14, "silver", "true"],
    ["lotofacil", 15, "gold", "false"],
    ["megasena", 4, "bronze", "false"],
    ["megasena", 5, "silver", "false"],
    ["megasena", 6, "gold", "false"],
  ] as const)("%s with %i hits: accessible name, metal and rays", (modality, hits, metal, rays) => {
    render(<BestHitStar modality={modality} bestHits={hits} />);
    expect(screen.getByRole("button", { name: `Melhor jogo: ${hits} acertos` })).toBeInTheDocument();
    const svg = screen.getByTestId("best-hit-star");
    expect(svg).toHaveAttribute("data-metal", metal);
    expect(svg).toHaveAttribute("data-rays", rays);
    expect(screen.queryByTestId("best-hit-star-rays") !== null).toBe(rays === "true");
  });

  it("tap/click opens the label and Escape closes it (no hover-only)", () => {
    render(<BestHitStar modality="lotofacil" bestHits={12} />);
    expect(screen.queryByRole("tooltip")).toBeNull();
    const button = screen.getByRole("button", { name: "Melhor jogo: 12 acertos" });
    act(() => button.focus()); // keyboard: Tab to the star
    fireEvent.click(button); // Enter/Space/tap
    expect(screen.getByRole("tooltip")).toHaveTextContent("Melhor jogo da carteira: 12 acertos");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("is focusable by keyboard and shows the label on focus", () => {
    render(<BestHitStar modality="megasena" bestHits={5} />);
    const button = screen.getByRole("button", { name: "Melhor jogo: 5 acertos" });
    act(() => button.focus());
    expect(button).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Melhor jogo da carteira: 5 acertos");
  });
});
