import { db } from "./firebase";
import {
  doc,
  setDoc,
  serverTimestamp,
  collection,
  addDoc,
} from "firebase/firestore";

// ----------------------------
// Create a new game
// ----------------------------
export async function createGame(title: string): Promise<string | null> {
  try {
    const gameId = `game_${Date.now()}`;
    await setDoc(doc(db, "games", gameId), {
      title,
      createdAt: serverTimestamp(),
    });
    return gameId;
  } catch (error) {
    console.error("❌ Failed to create game:", error);
    return null;
  }
}

// ----------------------------
// Save a solved word (subcollection)
// ----------------------------
export async function saveSolvedWord(
  gameId: string,
  word: string,
  solver: string
) {
  try {
    await addDoc(collection(db, "games", gameId, "solvedWords"), {
      word,
      solver,
      timestamp: serverTimestamp(), // ✅ works fine here
    });
    console.log(`✅ Saved word "${word}" for ${solver}`);
  } catch (error) {
    console.error("❌ Failed to save solved word:", error);
  }
}

// ----------------------------
// Save a chat message (subcollection)
// ----------------------------
export async function saveChatMessage(
  gameId: string,
  sender: string,
  message: string
) {
  try {
    await addDoc(collection(db, "games", gameId, "chat"), {
      sender,
      message,
      timestamp: serverTimestamp(), // ✅ works fine here
    });
    console.log(`💬 Chat message saved by ${sender}`);
  } catch (error) {
    console.error("❌ Failed to save chat message:", error);
  }
}
