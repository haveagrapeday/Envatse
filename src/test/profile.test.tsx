import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSettings } from "@/lib/settings";
import { routeTree } from "@/routeTree.gen";

type User = { id: string; email: string; email_confirmed_at: string };

// A stand-in for Supabase auth that the tests can drive.
const auth = vi.hoisted(() => {
  let user: User | null = null;
  const listeners = new Set<(event: string, session: { user: User } | null) => void>();
  return {
    switchTo(next: User | null) {
      user = next;
      listeners.forEach((l) => l("CHANGE", user && { user }));
    },
    onAuthStateChange(listener: (event: string, session: { user: User } | null) => void) {
      listeners.add(listener);
      listener("INITIAL_SESSION", user && { user });
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    },
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    updateUser: vi.fn(),
  };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));

const account = (id: string): User => ({
  id,
  email: `${id}@example.com`,
  email_confirmed_at: "2026-01-01T00:00:00Z",
});

// Node's own localStorage global shadows jsdom's, so provide an in-memory one.
let storage = new Map<string, string>();
beforeEach(() => {
  storage = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  // Most tests read English; the app itself defaults to Thai.
  storage.set("birdy-recycle-lang", "en");
  auth.switchTo(account("alice"));
});

afterEach(() => {
  // Sonner keeps toasts in a global queue that outlives a render.
  toast.getToasts().forEach((item) => toast.dismiss(item.id));
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  return router;
}

async function openProfile() {
  renderAt("/profile");
  await screen.findByText("Account settings");
}

const progress = (totalPackages: number, profileName: string) =>
  JSON.stringify({ totalPackages, profileName, pendingXp: totalPackages * 10, streak: 3 });
const THAI = /[\u0E00-\u0E7F]/;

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

  it("shows the account email", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: /^Email/ }));

    expect(screen.getByText("alice@example.com")).toBeTruthy();
  });

  it("never persists passwords", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: /Change password/ }));
    fireEvent.change(screen.getByLabelText(/Current password/), {
      target: { value: "old-secret" },
    });
    fireEvent.change(screen.getByLabelText(/^New password/), {
      target: { value: "new-secret-1" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm new password/), {
      target: { value: "new-secret-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Review changes/ }));
    auth.signInWithPassword.mockResolvedValue({ error: null });
    auth.updateUser.mockResolvedValue({ error: null });
    fireEvent.click(screen.getByRole("button", { name: /Save/ }));

    await vi.waitFor(() =>
      expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-secret-1" }),
    );
    expect(JSON.stringify([...storage])).not.toContain("secret");
  });

  it("stores device toggles", async () => {
    await openProfile();
    fireEvent.click(screen.getByRole("switch", { name: /Camera access/ }));

    expect(getSettings().cameraAccess).toBe(false);
  });
});

describe("Guest profile", () => {
  it("hides stats and account rows until sign-in", async () => {
    auth.switchTo(null);
    storage.set("birdy-recycle-v1", progress(7, "Guesty"));
    renderAt("/profile");
    await screen.findByText("Sign in to save your progress");

    expect(screen.getByRole("button", { name: "Sign in / Register" })).toBeTruthy();
    for (const hidden of ["Account settings", "Guesty", "Packages", "Day streak", "70"]) {
      expect(screen.queryByText(hidden)).toBeNull();
    }
  });

  it("switches the whole screen between languages", async () => {
    auth.switchTo(null);
    storage.delete("birdy-recycle-lang");
    renderAt("/profile");
    await screen.findByText("เข้าสู่ระบบเพื่อบันทึกความคืบหน้า");

    fireEvent.click(screen.getByRole("button", { name: "เปลี่ยนภาษา" }));
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    await screen.findByText("Sign in to save your progress");
    // The picker names Thai in Thai; nothing else may be left over.
    expect(document.body.textContent?.replace("ไทย", "")).not.toMatch(THAI);
    expect(storage.get("birdy-recycle-lang")).toBe("en");
  });
});

describe("Per-account data", () => {
  it("never shows one account's progress to another or to a guest", async () => {
    storage.set("birdy-recycle-v1:alice", progress(7, "Alice A"));
    renderAt("/profile");
    await screen.findByText("Alice A");

    act(() => auth.switchTo(account("bob")));
    await screen.findByText("Recycler");
    expect(screen.queryByText("Alice A")).toBeNull();
    expect(screen.getByText("Level 1 · 0 packages")).toBeTruthy();

    act(() => auth.switchTo(null));
    await screen.findByText("Sign in to save your progress");
    expect(screen.queryByText("Alice A")).toBeNull();
  });

  it("gives guest progress to a newly registered account only", async () => {
    auth.switchTo(null);
    storage.set("birdy-recycle-v1", progress(4, "Guesty"));
    renderAt("/profile");
    fireEvent.click(await screen.findByRole("button", { name: "Sign in / Register" }));
    fireEvent.click(screen.getByRole("button", { name: "Create a new account" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "carol@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "long-enough-1" } });
    auth.signUp.mockImplementation(async () => {
      auth.switchTo(account("carol"));
      return { data: { user: { identities: [{}] }, session: {} }, error: null };
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Register" }));
    });

    await screen.findByText("Guesty");
    expect(storage.has("birdy-recycle-v1")).toBe(false);
    expect(storage.get("birdy-recycle-v1:carol")).toContain("Guesty");
  });
});

describe("Language", () => {
  it.each(["/", "/journey", "/scan", "/record", "/bag", "/profile"])(
    "shows no Thai text in English mode on %s",
    async (path) => {
      renderAt(path);
      await screen.findByRole("link", { name: "Home" });
      // Effects load the saved language and the session.
      await vi.waitFor(() => expect(document.title).not.toMatch(THAI));

      const labels = [...document.querySelectorAll("[aria-label], [alt], [placeholder]")]
        .map((el) => ["aria-label", "alt", "placeholder"].map((a) => el.getAttribute(a)).join(" "))
        .join(" ");
      // The language picker names Thai in Thai.
      const text = document.body.textContent?.replace("ไทย", "") ?? "";
      expect(`${text} ${labels}`).not.toMatch(THAI);
    },
  );

  it.each(["/", "/journey", "/scan", "/record", "/bag", "/profile"])(
    "shows no leftover English in Thai mode on %s",
    async (path) => {
      storage.set("birdy-recycle-lang", "th");
      renderAt(path);
      await screen.findByRole("link", { name: "หน้าแรก" });

      // Brand names, units and the account's own email stay in Latin letters.
      const text = document.body.textContent?.replace(
        /alice@example\.com|EnVaste|English|CO2|HTTPS|XP|YOLO|PET|AA/g,
        "",
      );
      expect(text).not.toMatch(/[A-Za-z]{2,}/);
    },
  );
});
