import { NextResponse } from 'next/server';
import { GoogleGenAI, Type, Schema } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    topic: { type: Type.STRING },
    metrics: {
      type: Type.OBJECT,
      properties: {
        searchVolumeScore: { type: Type.NUMBER },
        competitionScore: { type: Type.NUMBER },
        demandScore: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
        reasoning: { type: Type.STRING }
      },
      required: ["searchVolumeScore", "competitionScore", "demandScore", "reasoning"]
    },
    topAngles: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    winningPackage: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        thumbnailConcept: { type: Type.STRING }
      },
      required: ["title", "thumbnailConcept"]
    }
  },
  required: ["topic", "metrics", "topAngles", "winningPackage"]
};

async function fetchYouTubeCompetitors(query: string) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return [];

  try {
    // 1. Search top 5 videos
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=5&q=${encodeURIComponent(query)}&type=video&key=${apiKey}`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return [];
    const searchData = await searchRes.json();

    const items = searchData.items || [];
    if (items.length === 0) return [];

    const videoIds = items.map((i: any) => i.id.videoId).join(',');
    const channelIds = [...new Set(items.map((i: any) => i.snippet.channelId))].join(',');

    // 2. Fetch video stats (viewCount, likeCount, commentCount)
    const videoStatsUrl = `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${videoIds}&key=${apiKey}`;
    const videoStatsRes = await fetch(videoStatsUrl);
    const videoStatsData = videoStatsRes.ok ? await videoStatsRes.json() : { items: [] };

    // 3. Fetch channel stats (subscriberCount)
    const channelStatsUrl = `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${channelIds}&key=${apiKey}`;
    const channelStatsRes = await fetch(channelStatsUrl);
    const channelStatsData = channelStatsRes.ok ? await channelStatsRes.json() : { items: [] };

    const videoStatsMap = new Map(videoStatsData.items?.map((v: any) => [v.id, v.statistics]));
    const channelStatsMap = new Map(channelStatsData.items?.map((c: any) => [c.id, c.statistics]));

    return items.map((item: any) => {
      const vId = item.id.videoId;
      const cId = item.snippet.channelId;
      const vStats: any = videoStatsMap.get(vId) || {};
      const cStats: any = channelStatsMap.get(cId) || {};

      return {
        id: vId,
        title: item.snippet.title,
        channelTitle: item.snippet.channelTitle,
        publishedAt: item.snippet.publishedAt,
        viewCount: vStats.viewCount || '0',
        likeCount: vStats.likeCount || '0',
        commentCount: vStats.commentCount || '0',
        subscriberCount: cStats.subscriberCount || '0',
        url: `https://www.youtube.com/watch?v=${vId}`
      };
    });
  } catch (err) {
    console.error("YouTube Enrichment Error:", err);
    return [];
  }
}

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured in server environment.' }, { status: 500 });
    }

    const { idea } = await req.json();
    if (!idea || !idea.trim()) {
      return NextResponse.json({ error: 'Video idea is required.' }, { status: 400 });
    }

    const competitors = await fetchYouTubeCompetitors(idea);

    const prompt = `You are an expert YouTube growth strategist.
Video Idea: "${idea}"

REAL-TIME ENRICHED COMPETITOR METRICS:
${JSON.stringify(competitors, null, 2)}

ANALYZE THIS IDEA BASED ON REAL STATS:
1. Search Volume Score (1-100): High volume if recent competitor videos have high view counts relative to channel subscribers.
2. Competition Score (1-100): Score 80-100 if top ranking videos are from massive channels with millions of views.
3. Demand Score: Grant "High" only if there is a realistic market gap or strong search demand without total niche saturation. Mark "Medium" (Caution) or "Low" (Avoid) if saturated.
4. Reasoning: Cite specific competitor numbers in your explanation.
5. Provide 5 unique viral angles to stand out.
6. Provide 1 CTR-optimized Title + Thumbnail concept.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
      }
    });

    const parsedData = JSON.parse(response.text || '{}');

    return NextResponse.json({
      ...parsedData,
      competitors
    });

  } catch (error: any) {
    console.error("API Route Error:", error);
    return NextResponse.json({ error: error.message || 'Failed to analyze video idea.' }, { status: 500 });
  }
}