"use client";
import React, { useState } from "react";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.NEXT_PUBLIC_GEMINI_API_KEY || "");

export default function ChatWithAI() {
  const [messages, setMessages] = useState<{ sender: string; text: string }[]>([]);
  const [input, setInput] = useState("");

  const sendMessage = async () => {
    if (!input.trim()) return;

    // Add user message
    const newMessages = [...messages, { sender: "You", text: input }];
    setMessages(newMessages);

    try {
      const model = genAI.getGenerativeModel({ model: "gemini-pro" });
      const result = await model.generateContent(input);
      const reply = result.response.text();

      setMessages([...newMessages, { sender: "AI", text: reply }]);
    } catch (err) {
      console.error(err);
      setMessages([...newMessages, { sender: "AI", text: "⚠️ Error connecting to Gemini." }]);
    }

    setInput("");
  };

  return (
    <div className="flex flex-col bg-gray-900 rounded-lg shadow-lg p-3 w-80 h-[400px]">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-2 text-sm text-white">
        {messages.map((m, i) => (
          <div key={i} className={m.sender === "AI" ? "text-green-400" : "text-blue-400"}>
            <strong>{m.sender}:</strong> {m.text}
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="flex mt-2">
        <input
          className="flex-1 p-2 rounded-l bg-gray-800 text-white focus:outline-none"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask AI..."
        />
        <button
          onClick={sendMessage}
          className="bg-purple-600 px-4 rounded-r hover:bg-purple-700"
        >
          Send
        </button>
      </div>
    </div>
  );
}
