/**
 * #44 — the Features tiles are shown in two stages.
 *
 * The collection holds more entries than the section shows, so the control has to be able to reveal
 * them. Two things shape these assertions:
 *
 *  - The owner decided the hidden tiles stay IN THE DOM (so search engines index them), which means the
 *    number of tiles rendered and the number visible are different numbers. A test that counts tiles
 *    cannot tell "correctly hidden" from "absent", so the presence check and the visibility check are
 *    asserted TOGETHER — one without the other silently drops half the requirement.
 *  - The control must not exist when there is nothing to reveal: a button that reveals nothing is a
 *    dead control, and it is the failure mode a naive "is the button there" test would wave through.
 */
import type { Mock } from "vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("framer-motion");
vi.mock("react-intersection-observer");
vi.mock("@/hooks/useWixServices", () => ({
  useWixServices: vi.fn(),
}));

import { useWixServices } from "@/hooks/useWixServices";
import Services from "@/components/sections/Services";
import type { Service } from "@/types";

const mockUseWixServices = vi.mocked(useWixServices) as unknown as Mock;

/** The real collection holds eight; nine here proves the boundary is the limit, not the data. */
const collection = (count: number): Service[] =>
  Array.from({ length: count }, (_, i) => ({
    _id: `svc-${i + 1}`,
    title: `Feature ${i + 1}`,
    description: `Description ${i + 1}`,
    icon: "brain",
  }));

beforeEach(() => {
  vi.clearAllMocks();
  mockUseWixServices.mockReturnValue({ data: collection(9), isLoading: false, isError: false });
});

function renderSection() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Services />
    </MemoryRouter>,
  );
}

describe("the Features tiles are shown in two stages (#44)", () => {
  it("shows six tiles and keeps the rest in the DOM but not visible", () => {
    renderSection();

    // Default queries exclude inaccessible nodes, so this is the VISIBLE count...
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    // ...and this is everything RENDERED, hidden ones included (the owner's SEO decision).
    expect(screen.getAllByRole("listitem", { hidden: true })).toHaveLength(9);
  });

  it("offers a Show More control to reveal the rest", () => {
    renderSection();

    expect(screen.getByRole("button", { name: "Show More" })).toBeInTheDocument();
  });

  it("does not offer the control when the collection has nothing beyond the six", () => {
    mockUseWixServices.mockReturnValue({
      data: collection(6),
      isLoading: false,
      isError: false,
    });

    renderSection();

    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    expect(screen.queryByRole("button", { name: "Show More" })).not.toBeInTheDocument();
  });

  it("asks the hook for more than the six it displays", () => {
    renderSection();

    // The six-tile limit was the FETCH limit, which is why nothing else could ever be revealed.
    expect(mockUseWixServices.mock.calls[0]?.[0]).toBeGreaterThan(6);
  });
});

describe("revealing the rest (#44)", () => {
  // jsdom has no layout engine, so scrollIntoView does not exist until it is provided.
  const scrollSpy = vi.fn();

  beforeEach(() => {
    scrollSpy.mockClear();
    Element.prototype.scrollIntoView =
      scrollSpy as unknown as Element["scrollIntoView"];
  });

  const reveal = () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Show More" }));
  };

  it("reveals the remaining tiles and removes the control", () => {
    reveal();

    expect(screen.getAllByRole("listitem")).toHaveLength(9);
    // One-way: a control with nothing left to reveal is gone, not inert.
    expect(
      screen.queryByRole("button", { name: "Show More" }),
    ).not.toBeInTheDocument();
  });

  it("moves the newly revealed tiles into view, smoothly", () => {
    reveal();

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: "smooth" });
    // The target is the FIRST tile that was hidden - not the list, and not the control.
    expect(scrollSpy.mock.instances[0]).toBe(
      screen.getAllByRole("listitem", { hidden: true })[6],
    );
  });

  it("keeps every revealed tile a working link to its own detail page", () => {
    reveal();

    // "so they can be clicked on" - a reveal that produced inert tiles would pass a naive test.
    const revealed = screen.getAllByRole("listitem")[6];
    expect(revealed?.querySelector("a")?.getAttribute("href")).toBe(
      "/features/svc-7",
    );
  });
});

describe("the copy above the tiles (#44)", () => {
  it("labels the block Highlights", () => {
    renderSection();

    expect(screen.getByText("Highlights")).toBeInTheDocument();
    expect(screen.queryByText(/what i do/i)).not.toBeInTheDocument();
  });

  it("carries the regulated-environments sentence, verbatim", () => {
    renderSection();

    expect(
      screen.getByText(
        "Key areas where SkyeForge adds value to software engineering in regulated environments",
      ),
    ).toBeInTheDocument();
  });
});
