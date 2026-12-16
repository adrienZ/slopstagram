import type { OxfmtConfig } from "vite-plus/fmt";

// Vite+ reads this object from the `fmt` field of vite.config.ts.
export default {
  ignorePatterns: [
    ".agents/",
    ".claude/",
    "AGENTS.md",
    ".vscode",
    "test/fixtures/",
    "audit.json",
    ".nitro",
    "app/routeTree.gen.ts",
    "app/shadcn/**",
  ],
} satisfies OxfmtConfig;
