// Shared Audience Demand Analysis (Present in both modes)
export interface AudienceDemand {
    searchVolumeTier: 'High' | 'Medium' | 'Low';
    competitionScore: number; // 0 - 100
    targetAudiencePersona: string;
    topViewerPainPoints: string[];
    suggestedAngles: string[];
  }
  
  // Mode 1: Idea Analysis Output
  export interface IdeaAnalysis {
    mode: 'idea';
    viabilityScore: number;
    coreHook: string;
    differentiationFactor: string;
    audienceDemand: AudienceDemand;
  }
  
  // Mode 2: Script Analysis Output
  export interface ScriptAnalysis {
    mode: 'script';
    overallScore: number;
    estimatedDurationMinutes: number;
    wordCount: number;
    hookScore: number;
    dropOffRisks: Array<{
      timestamp: string;
      textExcerpt: string;
      riskLevel: 'low' | 'medium' | 'high';
      recommendation: string;
    }>;
    audienceDemand: AudienceDemand;
  }
  
  export type AnalysisResult = IdeaAnalysis | ScriptAnalysis;