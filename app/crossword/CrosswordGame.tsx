"use client";

import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/nextjs";
import { saveSolvedWord } from "../lib/gameService";
import { getGeminiResponse } from "../lib/gemini";
import { aiDecideAction } from "../lib/aiOpponent";
import { saveChatMessage, subscribeToChat } from "../lib/chatService";
import { doc, setDoc, updateDoc, getFirestore, serverTimestamp } from "firebase/firestore";

const db = getFirestore(); // Firebase initialized

// --- Helpers ---
const serializeGrid = (grid: string[][]) =>
  grid.flatMap((row, rowIndex) =>
    row.map((cell, colIndex) => ({
      row: rowIndex,
      col: colIndex,
      value: cell,
    }))
  );

const deserializeGrid = (
  serialized: { row: number; col: number; value: string }[],
  rows: number,
  cols: number
) => {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(""));
  serialized.forEach(({ row, col, value }) => {
    grid[row][col] = value;
  });
  return grid;
};

// --- Puzzle ---
const puzzle = {
  title: "Technology Theme",
  grid: [
    ["C", "P", "U", "", "", "", "R", "A", "M", ""],
    ["", "", "", "", "", "", "", "", "", ""],
    ["C", "L", "O", "U", "D", "", "", "", "", ""],
    ["", "", "", "", "", "", "", "", "", ""],
    ["R", "O", "U", "T", "E", "R", "", "", "", ""],
    ["", "", "", "", "", "", "", "", "", ""],
    ["A", "P", "P", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", "", "", ""],
    ["J", "A", "V", "A", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", "", "", ""],
  ],
  words: [
    { word: "CPU", clue: "The brain of the computer", positions: [[0, 0], [0, 1], [0, 2]] },
    { word: "RAM", clue: "Temporary computer memory", positions: [[0, 6], [0, 7], [0, 8]] },
    { word: "CLOUD", clue: "Where data is stored remotely", positions: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]] },
    { word: "ROUTER", clue: "Device that directs internet traffic", positions: [[4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5]] },
    { word: "APP", clue: "Software program on your phone", positions: [[6, 0], [6, 1], [6, 2]] },
    { word: "JAVA", clue: "Programming language & coffee", positions: [[8, 0], [8, 1], [8, 2], [8, 3]] },
  ],
};

type ChatMessage = { sender: "user" | "ai" | "system"; text: string };

export default function CrosswordPage() {
  const { user } = useUser();
  const userId = user?.id ?? null;

  // --- Game State ---
  const [gameId, setGameId] = useState(userId ? `${userId}_${Date.now()}` : `guest_${Date.now()}`);
  const [userGrid, setUserGrid] = useState(puzzle.grid.map((row) => row.map(() => "")));
  const [message, setMessage] = useState("");
  const [solvedWords, setSolvedWords] = useState<{ word: string; solver: string }[]>([]);
  const [player1Score, setPlayer1Score] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [playerMessage, setPlayerMessage] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [gameResult, setGameResult] = useState<string | null>(null);
  const [gameLocked, setGameLocked] = useState(true);
  const [startTime, setStartTime] = useState(Date.now());

  // NEW: typing indicator + taunts
  const [aiTyping, setAiTyping] = useState(false);
  const aiTaunts = [
    "😏 Is that all you got?",
    "😂 Too slow, human.",
    "🤖 I'm just warming up.",
    "🙄 You call that a strategy?",
    "🔥 Easy win for me!",
  ];

  const calcBonus = () => {
    const elapsed = (Date.now() - startTime) / 1000;
    if (elapsed < 30) return 5;
    if (elapsed < 60) return 2;
    return 0;
  };

  // --- Initialize game in Firestore ---
  useEffect(() => {
    const initGame = async () => {
      await setDoc(doc(db, "games", gameId), {
        gameId,
        userId,
        puzzleTitle: puzzle.title,
        createdAt: serverTimestamp(),
        userGrid: serializeGrid(userGrid),
        solvedWords: [],
        player1Score: 0,
        aiScore: 0,
        gameLocked: true,
        chat: [],
      });
    };
    initGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, userId]);

  // --- Subscribe to Chat ---
  useEffect(() => {
    const unsubscribe = subscribeToChat(gameId, (msgs) => setChat(msgs as ChatMessage[]));
    return () => unsubscribe();
  }, [gameId]);

  // --- Update Firebase ---
  const updateGameInFirebase = async () => {
    await updateDoc(doc(db, "games", gameId), {
      userGrid: serializeGrid(userGrid),
      solvedWords,
      player1Score,
      aiScore,
      gameLocked,
    });
  };

  // --- Handle crossword input ---
  const handleInput = async (row: number, col: number, val: string) => {
    if (
      solvedWords.some((w) =>
        puzzle.words.find((pw) => pw.word === w.word)?.positions.some(([r, c]) => r === row && c === col)
      )
    )
      return;

    const newGrid = userGrid.map((r) => [...r]);
    newGrid[row][col] = val.toUpperCase();
    setUserGrid(newGrid);

    for (const wordObj of puzzle.words) {
      const guess = wordObj.positions.map(([r, c]) => newGrid[r][c] || "").join("");
      if (guess === wordObj.word && !solvedWords.some((w) => w.word === wordObj.word)) {
        const bonus = calcBonus();
        setMessage(`🎉 You solved "${wordObj.word}"`);
        setSolvedWords((prev) => [...prev, { word: wordObj.word, solver: "Player" }]);
        setPlayer1Score((prev) => prev + 10 + bonus);
        setPlayerMessage(`✅ Solved ${wordObj.word} (+${10 + bonus})`);
        await saveSolvedWord(gameId, wordObj.word, "player1");
        await saveChatMessage(gameId, "system", `👏 Player solved ${wordObj.word}`);
        await saveChatMessage(gameId, "ai", `😮 Not bad! You cracked ${wordObj.word}.`);
        await updateGameInFirebase();
      }
    }
  };

  // --- Handle Chat / Guess ---
  const handleSend = async () => {
    if (!input.trim()) return;
    const userGuess = input.trim().toUpperCase();
    const userInput = input;
    setInput("");

    await saveChatMessage(gameId, "user", userInput);

    const foundWord = puzzle.words.find((w) => w.word === userGuess);
    if (foundWord && !solvedWords.some((w) => w.word === foundWord.word)) {
      const newGrid = userGrid.map((r) => [...r]);
      foundWord.positions.forEach(([r, c], i) => {
        newGrid[r][c] = userGuess[i];
      });
      setUserGrid(newGrid);

      const bonus = calcBonus();
      setPlayer1Score((prev) => prev + 10 + bonus);
      setSolvedWords((prev) => [...prev, { word: foundWord.word, solver: "Player" }]);
      setPlayerMessage(`✅ Solved ${foundWord.word} (+${10 + bonus})`);
      setMessage(`✅ You solved: ${foundWord.word}!`);
      await saveSolvedWord(gameId, foundWord.word, "player1");

      await saveChatMessage(gameId, "system", `🎯 Player guessed ${foundWord.word}`);
      await saveChatMessage(gameId, "ai", `🤔 Impressive… ${foundWord.word} is yours.`);
      await updateGameInFirebase();
    }

    // NEW — delay AI reply and show typing indicator
    setAiTyping(true);
    setTimeout(async () => {
      const aiReply = await getGeminiResponse(userGuess);
      const taunt = aiTaunts[Math.floor(Math.random() * aiTaunts.length)];
      await saveChatMessage(gameId, "ai", `${aiReply} ${taunt}`);
      setAiTyping(false);
    }, 2000 + Math.random() * 2000); // 2–4s realistic delay
  };

  // --- AI Auto-play ---
  useEffect(() => {
    if (solvedWords.length === puzzle.words.length) return;

    const runAI = async () => {
      const action = await aiDecideAction(
        puzzle.words.map((w) => w.word),
        solvedWords.map((w) => w.word)
      );

      if (action.type === "solve" && action.word && !solvedWords.some((w) => w.word === action.word)) {
        const wordObj = puzzle.words.find((w) => w.word === action.word);
        if (wordObj) {
          // Delay + typing while AI "thinks"
          setAiTyping(true);
          setTimeout(async () => {
            setUserGrid((prevGrid) => {
              const newGrid = prevGrid.map((r) => [...r]);
              wordObj.positions.forEach(([r, c], i) => {
                newGrid[r][c] = action.word![i];
              });
              return newGrid;
            });

            const bonus = calcBonus();
            setSolvedWords((prev) => [...prev, { word: action.word!, solver: "AI" }]);
            setAiScore((prev) => prev + 10 + bonus);
            setAiMessage(`🤖 Solved ${action.word} (+${10 + bonus})`);
            if (action.word) {
  await saveSolvedWord(gameId, action.word, "AI");
}


            const taunt = aiTaunts[Math.floor(Math.random() * aiTaunts.length)];
            await saveChatMessage(gameId, "system", `🤖 AI solved ${action.word}!`);
            await saveChatMessage(gameId, "ai", `😏 Too easy… ${action.word} was mine. ${taunt}`);

            await updateGameInFirebase();
            setAiTyping(false);
          }, 2000 + Math.random() * 2000);
        }
      } else if (action.type === "chat" && action.message) {
        // AI decides to chat — delay it and add a taunt
        setAiTyping(true);
        setTimeout(async () => {
          const taunt = aiTaunts[Math.floor(Math.random() * aiTaunts.length)];
          await saveChatMessage(gameId, "ai", `${action.message} ${taunt}`);
          setAiTyping(false);
        }, 2000 + Math.random() * 2000);
      }
    };

    const interval = setInterval(runAI, 5000);
    return () => clearInterval(interval);
  }, [solvedWords, player1Score, aiScore, gameId]);

  // --- Endgame ---
  useEffect(() => {
    if (solvedWords.length !== puzzle.words.length) return;

    const finalizeGame = async () => {
      let result = "";
      if (player1Score > aiScore) {
        result = "🏆 Player Wins!";
        await saveChatMessage(gameId, "system", result);
        await saveChatMessage(gameId, "ai", "😩 You actually beat me… respect!");
      } else if (aiScore > player1Score) {
        result = "🤖 AI Wins!";
        await saveChatMessage(gameId, "system", result);
        await saveChatMessage(gameId, "ai", "🏆 Victory! Too slow, human.");
      } else {
        result = "🤝 It's a tie!";
        await saveChatMessage(gameId, "system", result);
      }
      setGameResult(result);
      setGameLocked(false);
      await updateGameInFirebase();
    };

    const timeout = setTimeout(finalizeGame, 800);
    return () => clearTimeout(timeout);
  }, [solvedWords, player1Score, aiScore, gameId]);

  // --- Restart Game ---
  const restartGame = async () => {
    const newGameId = userId ? `${userId}_${Date.now()}` : `guest_${Date.now()}`;
    setGameId(newGameId);

    setUserGrid(puzzle.grid.map((row) => row.map(() => "")));
    setSolvedWords([]);
    setPlayer1Score(0);
    setAiScore(0);
    setChat([]);
    setMessage("");
    setInput("");
    setPlayerMessage(null);
    setAiMessage(null);
    setGameResult(null);
    setGameLocked(true);
    setStartTime(Date.now());
    setAiTyping(false);

    await setDoc(doc(db, "games", newGameId), {
      gameId: newGameId,
      userId,
      puzzleTitle: puzzle.title,
      createdAt: serverTimestamp(),
      userGrid: serializeGrid(puzzle.grid.map((row) => row.map(() => ""))),
      solvedWords: [],
      player1Score: 0,
      aiScore: 0,
      gameLocked: true,
      chat: [],
    });
  };

  // --- Render ---
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-black text-white">
      {/* LEFT: Crossword & Scores */}
      <div className="md:w-2/3 p-6">
        <h1 className="text-3xl font-bold mb-6">🧩 Crossword Game - {puzzle.title}</h1>
        <div className="flex gap-8 mb-6 text-lg items-center">
          <div className="bg-gray-800 p-4 rounded-xl shadow-lg">
            👤 Player: <span className="font-bold">{player1Score}</span>
            {playerMessage && <p className="text-green-400 text-sm mt-1">{playerMessage}</p>}
          </div>
          <div className="bg-gray-800 p-4 rounded-xl shadow-lg">
            🤖 AI: <span className="font-bold">{aiScore}</span>
            {aiMessage && <p className="text-green-400 text-sm mt-1">{aiMessage}</p>}
          </div>
        </div>

        {/* Game Result + Restart Button */}
        {gameResult && (
          <div className="mb-6 flex flex-col items-center gap-4">
            <div className="text-xl font-bold text-yellow-400">{gameResult}</div>
            <button
              onClick={restartGame}
              className="bg-red-600 px-6 py-2 rounded-lg shadow-lg hover:bg-red-700"
            >
              🔄 Restart Game
            </button>
          </div>
        )}

        {/* Crossword Grid */}
        <div className="grid grid-cols-10 gap-0.5 bg-gray-700 p-1">
          {puzzle.grid.map((row, rowIndex) =>
            row.map((cell, colIndex) => {
              if (cell === "")
                return (
                  <div key={`${rowIndex}-${colIndex}`} className="w-10 h-10 bg-gray-900 border border-gray-700"></div>
                );
              const entered = userGrid[rowIndex][colIndex];
              const isCorrect = entered && entered === cell;
              const isWrong = entered && entered !== cell;
const isLocked = solvedWords.some((w) => {
  const wordObj = puzzle.words.find((pw) => pw.word === w.word);
  if (!wordObj) return false;

  return wordObj.positions.some((pos) => {
    const r = pos[0];
    const c = pos[1];
    return r === rowIndex && c === colIndex;
  });
});


              return (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className="w-10 h-10 flex items-center justify-center border border-gray-400 bg-white"
                >
                  <input
                    type="text"
                    maxLength={1}
                    value={entered || ""}
                    disabled={isLocked}
                    onChange={(e) => handleInput(rowIndex, colIndex, e.target.value)}
                    className={`w-full h-full text-black text-center font-bold focus:outline-none 
                      ${isCorrect ? "bg-green-200 text-green-800" : ""}
                      ${isWrong ? "bg-red-200 text-red-800" : ""}
                      ${isLocked ? "bg-gray-300" : ""}
                    `}
                  />
                </div>
              );
            })
          )}
        </div>

        {message && <div className="mt-4 text-lg text-green-400">{message}</div>}
      </div>

      {/* RIGHT: Chat */}
      <div className="flex-1 p-6 border-l border-gray-700 flex flex-col">
        <h2 className="text-xl font-bold mb-4">💬 Chat with AI</h2>
        <div className="flex-1 bg-gray-900 rounded-lg p-4 overflow-y-auto space-y-2 min-h-[400px] max-h-[600px]">
          {chat.map((msg, i) => (
            <div
              key={i}
              className={`p-2 rounded-lg max-w-xs ${
                msg.sender === "user"
                  ? "bg-blue-600 self-end"
                  : msg.sender === "ai"
                  ? "bg-green-600 self-start"
                  : "bg-gray-700 text-center w-full"
              }`}
            >
              {msg.text}
            </div>
          ))}
          {aiTyping && (
            <div className="bg-green-600 self-start p-2 rounded-lg max-w-xs italic text-gray-200">
              🤖 AI is typing...
            </div>
          )}
        </div>
        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your guess or chat..."
            className="flex-1 p-2 rounded-lg bg-white text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button onClick={handleSend} className="bg-blue-500 px-4 py-2 rounded-lg">
            Send
          </button>
        </div>
      </div>

      {/* Clues */}
      <div className="mt-6 text-left md:w-1/3 p-6">
        <h2 className="text-xl font-semibold mb-2">📝 Clues</h2>
        <ul className="list-disc pl-6 space-y-1">
          {puzzle.words.map((w, i) => (
            <li key={i}>
              <strong>{w.word.length} letters:</strong> {w.clue}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
