import { Playlist, Track, MusicService, TransferJob } from '@/types';
import { SpotifyService } from './services/spotify';
import { DeezerService } from './services/deezer';
import { YouTubeService } from './services/youtube';

export class PlaylistTransferService {
  private services: Map<MusicService, any> = new Map();

  constructor(
    spotifyToken?: string,
    deezerToken?: string,
    youtubeToken?: string,
    youtubeApiKey?: string
  ) {
    if (spotifyToken) {
      this.services.set('spotify', new SpotifyService(spotifyToken));
    }
    if (deezerToken) {
      this.services.set('deezer', new DeezerService(deezerToken));
    }
    if (youtubeToken || youtubeApiKey) {
      this.services.set('youtube', new YouTubeService(youtubeToken, youtubeApiKey));
    }
  }

  async transferPlaylist(
    sourceService: MusicService,
    targetService: MusicService,
    playlistId: string,
    newPlaylistName?: string,
    onProgress?: (progress: number, matchedTracks: number, totalTracks: number) => void
  ): Promise<TransferJob> {
    const sourceServiceInstance = this.services.get(sourceService);
    const targetServiceInstance = this.services.get(targetService);

    if (!sourceServiceInstance || !targetServiceInstance) {
      throw new Error('Service not configured');
    }

    const transferJob: TransferJob = {
      id: this.generateId(),
      sourceService,
      targetService,
      sourcePlaylist: {} as Playlist,
      status: 'in_progress',
      progress: 0,
      matchedTracks: 0,
      totalTracks: 0,
      errors: [],
      createdAt: new Date(),
    };

    try {
      const tracks = await sourceServiceInstance.getPlaylistTracks(playlistId);
      transferJob.totalTracks = tracks.length;
      transferJob.sourcePlaylist = {
        id: playlistId,
        name: newPlaylistName || 'Transferred Playlist',
        tracks,
        service: sourceService,
      };

      const targetPlaylistId = await targetServiceInstance.createPlaylist(
        transferJob.sourcePlaylist.name,
        `Transferred from ${sourceService}`
      );

      const matchedTracks: Track[] = [];
      const errors: string[] = [];

      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        const searchQuery = `${track.artist} ${track.title}`;

        try {
          const matchedTrack = await targetServiceInstance.searchTrack(searchQuery);
          if (matchedTrack) {
            matchedTracks.push(matchedTrack);
            transferJob.matchedTracks++;
          } else {
            errors.push(`Could not find match for: ${track.artist} - ${track.title}`);
          }
        } catch (error) {
          errors.push(`Error searching for: ${track.artist} - ${track.title}`);
        }

        transferJob.progress = Math.round(((i + 1) / tracks.length) * 100);
        
        if (onProgress) {
          onProgress(transferJob.progress, transferJob.matchedTracks, transferJob.totalTracks);
        }

        await this.delay(100);
      }

      transferJob.status = 'completed';
      transferJob.errors = errors;

      return transferJob;

    } catch (error) {
      transferJob.status = 'failed';
      transferJob.errors = [`Transfer failed: ${error}`];
      throw error;
    }
  }

  async getPlaylists(service: MusicService): Promise<Playlist[]> {
    const serviceInstance = this.services.get(service);
    if (!serviceInstance) {
      throw new Error(`${service} service not configured`);
    }

    return await serviceInstance.getPlaylists();
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  static createSearchQuery(track: Track): string {
    return `${track.artist} ${track.title}`.replace(/[^\w\s]/g, '').trim();
  }

  static calculateSimilarity(track1: Track, track2: Track): number {
    const title1 = track1.title.toLowerCase().replace(/[^\w\s]/g, '');
    const title2 = track2.title.toLowerCase().replace(/[^\w\s]/g, '');
    const artist1 = track1.artist.toLowerCase().replace(/[^\w\s]/g, '');
    const artist2 = track2.artist.toLowerCase().replace(/[^\w\s]/g, '');

    const titleSimilarity = this.stringSimilarity(title1, title2);
    const artistSimilarity = this.stringSimilarity(artist1, artist2);

    return (titleSimilarity + artistSimilarity) / 2;
  }

  private static stringSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  private static levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }
}