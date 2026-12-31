import { useSyncExternalStore } from "react";
import type { Session as SupabaseSession } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Session =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; userId: string; email: string; emailConfirmed: boolean };

const LOADING: Session = { status: "loading" };
const ADOPT_KEY = "birdy-recycle-adopt";

let session: Session = LOADING;
const listeners = new Set<() => void>();
const adopters = new Set<(userId: string) => void>();

export function getSession(): Session {
  return session;
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSession(): Session {
  return useSyncExternalStore(subscribeSession, getSession, () => LOADING);
}

/**
 * Storage key for the current owner of on-device data. Guests use the bare key;
 * each account gets its own. `null` until we know who is using the app.
 */
export function ownerKey(base: string): string | null {
  if (session.status === "loading") return null;
  return session.status === "guest" ? base : `${base}:${session.userId}`;
}

/** Registers a data store that can hand guest data over to a newly registered account. */
export function onAdoptGuestData(adopt: (userId: string) => void): void {
  adopters.add(adopt);
}

/** Moves a saved guest entry to the account, unless the account already has one. */
export function adoptStorage(base: string, userId: string): void {
  try {
    const guest = window.localStorage.getItem(base);
    if (guest === null || window.localStorage.getItem(`${base}:${userId}`) !== null) return;
    window.localStorage.setItem(`${base}:${userId}`, guest);
    window.localStorage.removeItem(base);
  } catch {
    // Storage unavailable: nothing was saved, so there is nothing to move.
  }
}

/** Call before registering: the guest progress then belongs to that new account. */
export function markForAdoption(email: string | null): void {
  try {
    if (email) window.localStorage.setItem(ADOPT_KEY, email.trim().toLowerCase());
    else window.localStorage.removeItem(ADOPT_KEY);
  } catch {
    // Storage unavailable: nothing to adopt either.
  }
}

function adoptIfMarked(userId: string, email: string) {
  try {
    if (window.localStorage.getItem(ADOPT_KEY) !== email.toLowerCase()) return;
  } catch {
    return;
  }
  adopters.forEach((adopt) => adopt(userId));
  markForAdoption(null);
}

function apply(auth: SupabaseSession | null) {
  const user = auth?.user;
  const next: Session = user
    ? {
        status: "user",
        userId: user.id,
        email: user.email ?? "",
        emailConfirmed: Boolean(user.email_confirmed_at),
      }
    : { status: "guest" };
  if (JSON.stringify(next) === JSON.stringify(session)) return;
  // Move guest data first, so listeners only ever see the finished account.
  if (next.status === "user") adoptIfMarked(next.userId, next.email);
  session = next;
  listeners.forEach((listener) => listener());
}

/** Starts following the auth state. Returns a cleanup function. */
export function initSession(): () => void {
  try {
    const { data } = supabase.auth.onAuthStateChange((_event, auth) => apply(auth));
    return () => data.subscription.unsubscribe();
  } catch {
    // No backend configured: everyone is a guest.
    apply(null);
    return () => {};
  }
}
