import { Playlist, Track, MusicService } from '@/types';

export class SpotifyService {
  private accessToken: string | null = null;
  private baseUrl = 'https://api.spotify.com/v1';

  constructor(accessToken?: string) {
    this.accessToken = accessToken || null;
  }

  async getPlaylists(): Promise<Playlist[]> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(`${this.baseUrl}/me/playlists`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });

    if (!response.ok) throw new Error('Failed to fetch playlists');

    const data = await response.json();
    return data.items.map(this.mapSpotifyPlaylist);
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(`${this.baseUrl}/playlists/${playlistId}/tracks`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });

    if (!response.ok) throw new Error('Failed to fetch playlist tracks');

    const data = await response.json();
    return data.items.map((item: any) => this.mapSpotifyTrack(item.track));
  }

  async createPlaylist(name: string, description?: string): Promise<string> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const userResponse = await fetch(`${this.baseUrl}/me`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });

    if (!userResponse.ok) throw new Error('Failed to get user info');
    
    const user = await userResponse.json();

    const response = await fetch(`${this.baseUrl}/users/${user.id}/playlists`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        description,
        public: false,
      }),
    });

    if (!response.ok) throw new Error('Failed to create playlist');

    const playlist = await response.json();
    return playlist.id;
  }

  async searchTrack(query: string): Promise<Track | null> {
    if (!this.accessToken) throw new Error('Not authenticated');

    const response = await fetch(
      `${this.baseUrl}/search?q=${encodeURIComponent(query)}&type=track&limit=1`,
      {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
        },
      }
    );

    if (!response.ok) throw new Error('Search failed');

    const data = await response.json();
    const tracks = data.tracks.items;
    
    return tracks.length > 0 ? this.mapSpotifyTrack(tracks[0]) : null;
  }

  private mapSpotifyPlaylist(spotifyPlaylist: any): Playlist {
    return {
      id: spotifyPlaylist.id,
      name: spotifyPlaylist.name,
      description: spotifyPlaylist.description,
      tracks: [],
      service: 'spotify' as MusicService,
      imageUrl: spotifyPlaylist.images?.[0]?.url,
      isPublic: spotifyPlaylist.public,
    };
  }

  private mapSpotifyTrack(spotifyTrack: any): Track {
    return {
      id: spotifyTrack.id,
      title: spotifyTrack.name,
      artist: spotifyTrack.artists.map((a: any) => a.name).join(', '),
      album: spotifyTrack.album?.name,
      duration: spotifyTrack.duration_ms,
      spotifyId: spotifyTrack.id,
    };
  }
}