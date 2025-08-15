import { Playlist, Track, MusicService } from '@/types';

export class DeezerService {
  private accessToken: string | null = null;
  private baseUrl = 'https://api.deezer.com';

  constructor(accessToken?: string) {
    this.accessToken = accessToken || null;
  }

  async getPlaylists(): Promise<Playlist[]> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(`${this.baseUrl}/user/me/playlists?access_token=${this.accessToken}`);

    if (!response.ok) throw new Error('Failed to fetch playlists');

    const data = await response.json();
    return data.data.map(this.mapDeezerPlaylist);
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    const response = await fetch(`${this.baseUrl}/playlist/${playlistId}/tracks`);

    if (!response.ok) throw new Error('Failed to fetch playlist tracks');

    const data = await response.json();
    return data.data.map(this.mapDeezerTrack);
  }

  async createPlaylist(name: string, description?: string): Promise<string> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(`${this.baseUrl}/user/me/playlists`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        title: name,
        description: description || '',
        access_token: this.accessToken,
      }),
    });

    if (!response.ok) throw new Error('Failed to create playlist');

    const playlist = await response.json();
    return playlist.id.toString();
  }

  async searchTrack(query: string): Promise<Track | null> {
    const response = await fetch(
      `${this.baseUrl}/search/track?q=${encodeURIComponent(query)}&limit=1`
    );

    if (!response.ok) throw new Error('Search failed');

    const data = await response.json();
    const tracks = data.data;
    
    return tracks.length > 0 ? this.mapDeezerTrack(tracks[0]) : null;
  }

  private mapDeezerPlaylist(deezerPlaylist: any): Playlist {
    return {
      id: deezerPlaylist.id.toString(),
      name: deezerPlaylist.title,
      description: deezerPlaylist.description,
      tracks: [],
      service: 'deezer' as MusicService,
      imageUrl: deezerPlaylist.picture_medium,
      isPublic: deezerPlaylist.public,
    };
  }

  private mapDeezerTrack(deezerTrack: any): Track {
    return {
      id: deezerTrack.id.toString(),
      title: deezerTrack.title,
      artist: deezerTrack.artist.name,
      album: deezerTrack.album?.title,
      duration: deezerTrack.duration * 1000,
      deezerId: deezerTrack.id.toString(),
    };
  }
}