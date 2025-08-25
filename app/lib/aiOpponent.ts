// lib/aiOpponent.ts
import { getGeminiResponse } from "./gemini";

export type AIAction = {
  type: "solve" | "chat" | "idle";
  word?: string;
  message?: string;
};

const AI_DIFFICULTY = {
  solveChance: 0.75, // 75% chance AI solves correctly
  mistakeChance: 0.15, // 15% wrong word
  giveUpChance: 0.10, // 10% skip
};

export function aiDecideAction(
  availableWords: string[],
  solvedWords: string[]
): Promise<AIAction> {
  return new Promise(async (resolve) => {
    const delay = Math.floor(Math.random() * 5000) + 3000; // 3–8s delay
    setTimeout(async () => {
      const remaining = availableWords.filter(w => !solvedWords.includes(w));
      if (remaining.length === 0) {
        return resolve({ type: "idle" });
      }

      const roll = Math.random();

      if (roll < AI_DIFFICULTY.solveChance) {
        // ✅ Solve a word
        const word = remaining[Math.floor(Math.random() * remaining.length)];
        resolve({ type: "solve", word });
      } else if (roll < AI_DIFFICULTY.solveChance + AI_DIFFICULTY.mistakeChance) {
        // ❌ Wrong guess
        resolve({ type: "chat", message: "I think the answer is XYZ? 🤔" });
      } else {
        // 🚪 Give up
        resolve({ type: "chat", message: "Hmm... I’ll skip this one." });
      }
    }, delay);
  });
}

export async function aiGenerateMessage(context: string): Promise<string> {
  try {
    const response = await getGeminiResponse(
      `You are a playful crossword AI. Context: ${context}. Respond concisely with personality.`
    );
    return response;
  } catch (e) {
    return "🤖 I'm thinking...";
  }
}
