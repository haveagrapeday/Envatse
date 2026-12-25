import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSettings } from "@/lib/settings";
import { routeTree } from "@/routeTree.gen";

// Node's own localStorage global shadows jsdom's, so provide an in-memory one.
let storage = new Map<string, string>();
beforeEach(() => {
  storage = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openProfile() {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/profile"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByText(/Account settings/);
}

describe("Profile settings", () => {
  it("shows a diff and saves only after confirmation", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: /Local area/ }));
    fireEvent.change(screen.getByLabelText(/District or city/), { target: { value: "Bang Rak" } });
    fireEvent.click(screen.getByRole("button", { name: /Review changes/ }));

    expect(screen.getByText("Bang Rak", { selector: "ins" })).toBeTruthy();
    expect(getSettings().area).toBe("");

    fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    expect(getSettings().area).toBe("Bang Rak");
  });

  it("verifies an email with the demo code", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: /^อีเมล · Email/ }));
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: "a@b.co" } });
    fireEvent.click(screen.getByRole("button", { name: /Review changes/ }));
    fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    fireEvent.click(screen.getByRole("button", { name: /Send verification code/ }));
    const code = /Your code is (\d{6})/.exec(document.body.textContent ?? "")?.[1] ?? "";
    fireEvent.change(screen.getByLabelText(/6-digit code/), { target: { value: code } });
    fireEvent.click(screen.getByRole("button", { name: /· Verify$/ }));

    expect(getSettings().emailVerified).toBe(true);
  });

  it("never persists passwords", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: /Change password/ }));
    fireEvent.change(screen.getByLabelText(/Current password/), {
      target: { value: "old-secret" },
    });
    fireEvent.change(screen.getByLabelText(/· New password/), {
      target: { value: "new-secret-1" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm new password/), {
      target: { value: "new-secret-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Review changes/ }));
    fireEvent.click(screen.getByRole("button", { name: /Save/ }));

    expect(JSON.stringify([...storage])).not.toContain("secret");
  });

  it("stores device toggles", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("switch", { name: /Camera access/ }));

    expect(getSettings().cameraAccess).toBe(false);
  });
});
