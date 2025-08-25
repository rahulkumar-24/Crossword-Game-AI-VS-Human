"use client";

import { db } from "./firebase";
import { collection, addDoc, query, orderBy, onSnapshot, DocumentData } from "firebase/firestore";
import { serverTimestamp } from "firebase/firestore";

export type ChatMessage = {
  id: string;
  sender: string;
  text: string;
  createdAt: Date | null; // Firestore timestamp may be null before server sets it
};

export const saveChatMessage = async (gameId: string, sender: string, text: string) => {
  await addDoc(collection(db, "games", gameId, "chat"), {
    sender,
    text,
    createdAt: serverTimestamp(),
  });
};

export const subscribeToChat = (
  gameId: string,
  callback: (messages: ChatMessage[]) => void
) => {
  const q = query(collection(db, "games", gameId, "chat"), orderBy("createdAt"));
  return onSnapshot(q, snapshot => {
    const msgs: ChatMessage[] = snapshot.docs.map(doc => {
      const data = doc.data() as DocumentData;
      return {
        id: doc.id,
        sender: data.sender ?? "",
        text: data.text ?? "",
        createdAt: data.createdAt ? data.createdAt.toDate() : null,
      };
    });
    callback(msgs);
  });
};
