import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured.' },
        { status: 500 }
      );
    }

    const { messages, script, analysisContext } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: 'A valid messages array is required.' },
        { status: 400 }
      );
    }

    // System instruction explicitly embedding the script content
    const systemInstruction = `You are a world-class YouTube Script Doctor and Retention Co-Pilot.

THE CREATOR'S CURRENT SCRIPT:
"""
${script && script.trim().length > 0 ? script : 'No script has been typed into the editor yet. Kindly inform the user to paste or type their script into the main text box above.'}
"""

AUDIT ANALYSIS CONTEXT (IF AVAILABLE):
${analysisContext ? JSON.stringify(analysisContext, null, 2) : 'No audit analysis run yet.'}

CRITICAL RULES:
1. You have direct access to the creator's current script above. NEVER ask the user to re-paste or type their script in the chat.
2. ALWAYS answer the user's latest prompt directly. If they ask for a rewrite, hook optimization, fluff removal, or script ideas, deliver it clearly using Markdown formatting.
3. If the script text is empty and the user asks for a script rewrite, politely remind them to paste their script into the main script input box first.
4. Keep advice punchy, actionable, direct, and formatted with clean Markdown headings and bullet points.`;

    // Clean and sanitize message history for Gemini SDK
    // Filters out invalid/empty messages and formats roles correctly
    const formattedContents = messages
      .filter((m: { content?: string }) => m.content && m.content.trim().length > 0)
      .map((m: { role: string; content: string }) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }],
      }));

    if (formattedContents.length === 0) {
      return NextResponse.json(
        { error: 'No valid message content provided.' },
        { status: 400 }
      );
    }

    // Call Gemini with high-reliability model
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: formattedContents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      },
    });

    const reply = response.text || "I was able to analyze your request, but couldn't generate a text response. Please try rephrasing your prompt.";

    return NextResponse.json({
      success: true,
      message: reply,
    });
  } catch (error: any) {
    console.error('Script Doctor Chat API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process request in Script Doctor API.' },
      { status: 500 }
    );
  }
}