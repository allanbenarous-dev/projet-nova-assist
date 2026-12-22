import "server-only";

// Pannes simulées (AD-11) : actives UNIQUEMENT si APP_ENV=test. En production
// ou en local sans APP_ENV=test, cette fonction renvoie toujours false.
export type Panne = "orders_503" | "returns_503" | "returns_lost_response" | "search_503";

export function panneActive(panne: Panne): boolean {
  if (process.env.APP_ENV !== "test") {
    return false;
  }
  return (process.env.FAULT_INJECTION ?? "")
    .split(",")
    .map((p) => p.trim())
    .includes(panne);
}
