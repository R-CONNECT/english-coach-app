export interface TranscriptItem {
  id: string;
  role: 'user' | 'model';
  text: string;
  isPartial?: boolean;
  timestamp: number;
}

export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface AudioVisualizerState {
  volume: number; // 0.0 to 1.0
}

export interface SavedSession {
  id: string;
  timestamp: number;
  transcripts: TranscriptItem[];
}

export interface VocabularyItem {
  id: string;
  text: string;
  note?: string;
  timestamp: number;
  isCompleted?: boolean;
}