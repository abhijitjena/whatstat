import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { STORED_FIELDS } from "@/lib/privacyCopy";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..");
const ROOT = path.resolve(HERE, "../..");

/** Source files under src/, excluding tests (the guard itself lives there). */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

/**
 * Phrasings a privacy review flagged as literally false, so they cannot drift
 * back in: the page load itself makes requests, CSP does not govern navigations,
 * and a stored Report does keep the title, names and phrases.
 */
const BANNED = [
  "since you arrived",
  "blocks every outbound",
  "refuses any outbound",
  "list stay empty",
  "Top words and top emojis stored",
  "unwrap",
];

describe("privacy copy", () => {
  it("names every field a stored Report keeps", () => {
    for (const field of [
      "chat title",
      "participant names",
      "top words",
      "top phrases",
      "top emojis",
      "the archetype",
    ]) {
      expect(STORED_FIELDS).toContain(field);
    }
  });

  it("states the count limits the analysis module enforces", () => {
    expect(STORED_FIELDS).toContain("top words (up to 50)");
    expect(STORED_FIELDS).toContain("top phrases (up to 50)");
    expect(STORED_FIELDS).toContain("top emojis (up to 12)");
  });

  it("keeps the flagged absolute phrasings out of src, README and CONTEXT", () => {
    const files = [
      ...sourceFiles(SRC),
      path.join(ROOT, "README.md"),
      path.join(ROOT, "CONTEXT.md"),
    ];
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8").toLowerCase();
      for (const phrase of BANNED) {
        if (text.includes(phrase.toLowerCase())) {
          hits.push(`${path.relative(ROOT, file)}: "${phrase}"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });
});
