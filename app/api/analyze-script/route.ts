import { NextResponse } from 'next/server';
import { GoogleGenAI, Type, Schema } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const scriptAnalysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    overallScore: { type: Type.NUMBER },
    estimatedDurationMinutes: { type: Type.NUMBER },
    wordCount: { type: Type.INTEGER },
    hookAnalysis: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER },
        strengths: { type: Type.STRING },
        weaknesses: { type: Type.STRING },
        improvedHook: { type: Type.STRING }
      },
      required: ["score", "strengths", "weaknesses", "improvedHook"]
    },
    dropOffRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timestampEstimate: { type: Type.STRING },
          excerpt: { type: Type.STRING },
          riskLevel: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
          issue: { type: Type.STRING },
          suggestedFix: { type: Type.STRING }
        },
        required: ["timestampEstimate", "excerpt", "riskLevel", "issue", "suggestedFix"]
      }
    },
    pacingFeedback: { type: Type.STRING }
  },
  required: ["overallScore", "estimatedDurationMinutes", "wordCount", "hookAnalysis", "dropOffRisks", "pacingFeedback"]
};

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured.' }, { status: 500 });
    }

    const { script, targetTopic } = await req.json();
    if (!script || !script.trim()) {
      return NextResponse.json({ error: 'Script content is required.' }, { status: 400 });
    }

    const prompt = `You are a ruthless YouTube Content Strategist and Conceptual Retention Engineer.

CRITICAL DIRECTIVE: Do NOT critique grammar, tone, word choice, or sentence structure. 
Evaluate 100% EXCLUSIVELY the underlying IDEA, CONCEPTUAL LOGIC, VALUE PROPOSITION, and INFORMATION ARCHITECTURE.

Target Topic/Context: "${targetTopic || 'General Video'}"

SCRIPT CONTENT TO AUDIT:
"""
${script}
"""

STRICT CONCEPT-ONLY EVALUATION CRITERIA:
1. Metrics: Calculate word count and estimated speak-time duration (assume 140 words/min).
2. The Core Hook Concept (0:00 - 0:30): Score 1-100 based strictly on premise viability. Does the initial concept create an irresistible "open loop" or curiosity gap? Explain what concept works, why the core premise fails or drags, and pitch a conceptually stronger angle/premise for the hook.
3. Conceptual Drop-Off Risks: Identify where the IDEAS stall. Look for weak value density, redundant points, conceptual detours, unfulfilled setups, or sudden drops in viewer payoff. Quote the relevant excerpt, name the conceptual flaw, and give a structural/idea pivot to fix it.
4. Value Pacing Feedback: Evaluate how the core arguments and insights progress. Is the intellectual payoff delivered fast enough to justify the viewer's time?`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: scriptAnalysisSchema,
      }
    });

    const parsedData = JSON.parse(response.text || '{}');

    return NextResponse.json({
      success: true,
      analysis: parsedData
    });

  } catch (error: any) {
    console.error("Script Analysis Error:", error);
    return NextResponse.json({ error: error.message || 'Failed to analyze script.' }, { status: 500 });
  }
}