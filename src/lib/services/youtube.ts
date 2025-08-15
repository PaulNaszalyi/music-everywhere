import { Playlist, Track, MusicService } from '@/types';

export class YouTubeService {
  private accessToken: string | null = null;
  private apiKey: string | null = null;
  private baseUrl = 'https://www.googleapis.com/youtube/v3';

  constructor(accessToken?: string, apiKey?: string) {
    this.accessToken = accessToken || null;
    this.apiKey = apiKey || null;
  }

  async getPlaylists(): Promise<Playlist[]> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(
      `${this.baseUrl}/playlists?part=snippet&mine=true&maxResults=50`,
      {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
        },
      }
    );

    if (!response.ok) throw new Error('Failed to fetch playlists');

    const data = await response.json();
    return data.items.map(this.mapYouTubePlaylist);
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    const authHeader = this.accessToken 
      ? { 'Authorization': `Bearer ${this.accessToken}` }
      : {};

    const url = this.apiKey
      ? `${this.baseUrl}/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=50&key=${this.apiKey}`
      : `${this.baseUrl}/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=50`;

    const response = await fetch(url, {
      headers: authHeader,
    });

    if (!response.ok) throw new Error('Failed to fetch playlist tracks');

    const data = await response.json();
    return data.items.map(this.mapYouTubeTrack);
  }

  async createPlaylist(name: string, description?: string): Promise<string> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(`${this.baseUrl}/playlists?part=snippet,status`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        snippet: {
          title: name,
          description: description || '',
        },
        status: {
          privacyStatus: 'private',
        },
      }),
    });

    if (!response.ok) throw new Error('Failed to create playlist');

    const playlist = await response.json();
    return playlist.id;
  }

  async searchTrack(query: string): Promise<Track | null> {
    const authHeader = this.accessToken 
      ? { 'Authorization': `Bearer ${this.accessToken}` }
      : {};

    const url = this.apiKey
      ? `${this.baseUrl}/search?part=snippet&type=video&q=${encodeURIComponent(query)}&maxResults=1&key=${this.apiKey}`
      : `${this.baseUrl}/search?part=snippet&type=video&q=${encodeURIComponent(query)}&maxResults=1`;

    const response = await fetch(url, {
      headers: authHeader,
    });

    if (!response.ok) throw new Error('Search failed');

    const data = await response.json();
    const videos = data.items;
    
    return videos.length > 0 ? this.mapYouTubeSearchResult(videos[0]) : null;
  }

  private mapYouTubePlaylist(youtubePlaylist: any): Playlist {
    return {
      id: youtubePlaylist.id,
      name: youtubePlaylist.snippet.title,
      description: youtubePlaylist.snippet.description,
      tracks: [],
      service: 'youtube' as MusicService,
      imageUrl: youtubePlaylist.snippet.thumbnails?.medium?.url,
      isPublic: false,
    };
  }

  private mapYouTubeTrack(youtubeItem: any): Track {
    const title = youtubeItem.snippet.title;
    const [artist, songTitle] = this.parseYouTubeTitle(title);

    return {
      id: youtubeItem.snippet.resourceId.videoId,
      title: songTitle || title,
      artist: artist || youtubeItem.snippet.videoOwnerChannelTitle || 'Unknown',
      youtubeId: youtubeItem.snippet.resourceId.videoId,
    };
  }

  private mapYouTubeSearchResult(youtubeVideo: any): Track {
    const title = youtubeVideo.snippet.title;
    const [artist, songTitle] = this.parseYouTubeTitle(title);

    return {
      id: youtubeVideo.id.videoId,
      title: songTitle || title,
      artist: artist || youtubeVideo.snippet.channelTitle || 'Unknown',
      youtubeId: youtubeVideo.id.videoId,
    };
  }

  private parseYouTubeTitle(title: string): [string | null, string | null] {
    const patterns = [
      /^(.+?)\s*-\s*(.+)$/,
      /^(.+?)\s*\|\s*(.+)$/,
      /^(.+?)\s*:\s*(.+)$/,
    ];

    for (const pattern of patterns) {
      const match = title.match(pattern);
      if (match) {
        return [match[1].trim(), match[2].trim()];
      }
    }

    return [null, title];
  }
}