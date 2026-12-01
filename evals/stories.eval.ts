import { defineAssistantEvals } from "./assistant-cases.ts";
import { worldAccounts } from "./assistant-world.ts";

defineAssistantEvals([
  {
    name: "every story of a mentioned account",
    question: `Montre-moi toutes les stories de @${worldAccounts.withSummary}, même les plus anciennes.`,
    expected: { tools: ["searchStoriesByUser"] },
  },
]);
