/**
 * #46 — the dependency floor.
 *
 * osv-scanner, grype and trivy all read the COMMITTED lock file, so "we bumped it once" is not a
 * guarantee: a later install can resolve back down inside the same semver range and quietly reintroduce
 * the advisories, with nothing to notice until CI runs again. This pins the floor the scanners require,
 * so a downgrade fails here rather than in a remote pipeline.
 *
 * The versions come from the advisories themselves:
 *   - react-router 7.18.4 fixes GHSA-mjj8-rxh9-q8f5; 7.18.5 fixes GHSA-2rq8-3rm6-2w8f and
 *     GHSA-qhgm-jj2j-75wj, so 7.18.5 is the floor that clears all three.
 *   - cross-spawn 7.1.0 fixes GHSA-ghv9-86vm-4v8m (9.2) and GHSA-m6qr-m48x-3xhh (8.3).
 */
import { describe, it, expect } from "vitest";
import lock from "../../package-lock.json";

/** Numeric dotted-semver comparison — enough for these versions, and it adds no dependency. */
function atLeast(installed: string, floor: string): boolean {
  const a = installed.split(".").map(Number);
  const b = floor.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left > right) return true;
    if (left < right) return false;
  }
  return true;
}

const packages = (
  lock as unknown as { packages: Record<string, { version?: string }> }
).packages;

function versionOf(name: string): string {
  const entry = packages[`node_modules/${name}`];
  if (!entry?.version) {
    throw new Error(`${name} is not resolved in package-lock.json`);
  }
  return entry.version;
}

describe("the dependency floor (#46)", () => {
  it("resolves react-router at or above the patched 7.18.5", () => {
    const installed = versionOf("react-router");

    expect(
      atLeast(installed, "7.18.5"),
      `react-router is ${installed}; the advisories are only cleared at 7.18.5 or above`,
    ).toBe(true);
  });

  it("resolves cross-spawn at or above the patched 7.1.0", () => {
    const installed = versionOf("cross-spawn");

    expect(
      atLeast(installed, "7.1.0"),
      `cross-spawn is ${installed}; the advisories are only cleared at 7.1.0 or above`,
    ).toBe(true);
  });
});
