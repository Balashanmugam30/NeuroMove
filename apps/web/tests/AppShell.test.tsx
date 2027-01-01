import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import React from "react";
import { AppShell } from "../components/layout/AppShell";
vi.mock("next/navigation", () => ({
  usePathname: () => "/live",
  useRouter: () => ({ push: vi.fn() }),
}));
describe("AppShell Layout", () => {
  it("renders the top bar, eight workspace destinations, research tools and main content", () => {
    render(
      <AppShell>
        <div>Test Content</div>
      </AppShell>,
    );
    expect(screen.getByText("NeuroMove")).toBeInTheDocument();
    const nav = within(screen.getByRole("navigation", { name: "Workspaces" }));
    expect(nav.getAllByRole("link")).toHaveLength(8);
    expect(nav.getByRole("link", { name: "Live Studio" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(nav.getByRole("link", { name: "Safety" })).toHaveAttribute(
      "href",
      "/safety",
    );
    expect(screen.getByRole("link", { name: "EEG Lab" })).toHaveAttribute(
      "href",
      "/eeg/analysis",
    );
    expect(
      within(screen.getByRole("banner")).getByRole("link", {
        name: "Simulation Lab",
      }),
    ).toHaveAttribute("href", "/robot");
    expect(screen.getByRole("main")).toHaveTextContent("Test Content");
  });
});
