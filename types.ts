
export type AppPhase = 'LOBBY' | 'SESSION';
export type GenerationMode = 'ANCHOR' | 'CONTINUOUS' | 'DUAL';

export interface TransientRefConfig {
  outfit: boolean;
  pose: boolean;
  composition: boolean;
  background: boolean;
  weight: number; // 0.1 - 1.0
}

export interface GenerationState {
  prompt: string;
  enhancedPrompt: string;
  isGenerating: boolean;
  mode: GenerationMode;
  error?: string;
}

export interface SessionItem {
  id: string;
  imageUrl: string;
  prompt: string;
  enhancedPrompt: string;
  timestamp: number;
}

export interface Session {
  id: string;
  baseCharacters: string[]; 
  baseWeights: number[]; // 每张原图对应的权重
  items: SessionItem[]; 
  startTime: number;
}

export interface HistorySession {
  id: string;
  baseCharacters: string[];
  baseWeights: number[];
  items: SessionItem[]; // 存储所有生成的帧
  lastImage: string;
  count: number;
  startTime: number;
}
