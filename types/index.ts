export interface AnalysisMetrics {
    searchVolumeScore: number;
    competitionScore: number;
    demandScore: 'Low' | 'Medium' | 'High';
    reasoning: string;
  }
  
  export interface ThumbnailPackage {
    title: string;
    thumbnailConcept: string;
  }
  
  export interface AnalysisResult {
    topic: string;
    metrics: AnalysisMetrics;
    topAngles: string[];
    winningPackage: ThumbnailPackage;
  }
  export interface CompetitorVideo {
    id: string;
    title: string;
    channelTitle: string;
    publishedAt: string;
    viewCount: string;
    likeCount: string;
    commentCount: string;
    subscriberCount: string;
    url: string;
  }
  
  export interface DemandMetrics {
    searchVolumeScore: number;
    competitionScore: number;
    demandScore: 'High' | 'Medium' | 'Low';
    reasoning: string;
  }
  
  export interface WinningPackage {
    title: string;
    thumbnailConcept: string;
  }
  
  export interface AnalysisResult {
    topic: string;
    metrics: DemandMetrics;
    topAngles: string[];
    winningPackage: WinningPackage;
    competitors?: CompetitorVideo[];
  }