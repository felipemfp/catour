/** Storage can be blocked, for example in private browsing. Nothing is then remembered. */
export function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** With `keep` false, forgets it instead. */
export function remember(key: string, value: string, keep = true): void {
  try {
    if (keep) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Nothing to do: the next visit starts without it.
  }
}
