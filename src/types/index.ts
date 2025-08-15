export type MusicService = 'spotify' | 'deezer' | 'youtube';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  spotifyId?: string;
  deezerId?: string;
  youtubeId?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  tracks: Track[];
  service: MusicService;
  imageUrl?: string;
  isPublic?: boolean;
  trackCount?: number;
}

export interface TransferJob {
  id: string;
  sourceService: MusicService;
  targetService: MusicService;
  sourcePlaylist: Playlist;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'paused' | 'quota_exceeded';
  progress: number;
  matchedTracks: number;
  totalTracks: number;
  currentTrack?: number;
  timeElapsed?: number;
  estimatedTimeRemaining?: number;
  currentTrackName?: string;
  statusMessage?: string;
  errors?: string[];
  createdAt: Date;
  targetPlaylistId?: string;
  processedTracks?: ProcessedTrack[];
  resumeFromTrack?: number;
}

export interface ProcessedTrack {
  index: number;
  name: string;
  artist: string;
  success: boolean;
  error?: string;
  targetId?: string;
}

export interface TransferQueue {
  id: string;
  name: string;
  jobs: TransferJob[];
  status: 'idle' | 'running' | 'paused' | 'completed';
  currentJobIndex: number;
  createdAt: Date;
  lastResumedAt?: Date;
}

export interface ServiceConnection {
  service: MusicService;
  isConnected: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
  userInfo?: {
    username?: string;
    email?: string;
    displayName?: string;
    profileImageUrl?: string;
  };
}