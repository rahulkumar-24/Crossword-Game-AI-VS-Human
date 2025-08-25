import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.NEXT_PUBLIC_GEMINI_API_KEY!);

export const getGeminiResponse = async (message: string) => {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(message);
    return result.response.text();
  } catch (err) {
    console.error("Gemini API error:", err);
    return "⚠️ AI not responding. Please check your Gemini API key.";
  }
};
