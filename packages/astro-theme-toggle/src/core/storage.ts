/**
 * localStorage access that never throws. Browsers throw on any access, even
 * `typeof localStorage`, when the visitor blocks site data, and `setItem` throws
 * when the quota is full. The theme then still works, it is just not remembered.
 */

export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered.
  }
}

export function removeStored(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing stored to remove.
  }
}
