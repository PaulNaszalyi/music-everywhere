import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/route';

export async function POST(request: NextRequest) {
  try {
    const { sourceService, targetService, playlistId } = await request.json();

    if (!sourceService || !targetService || !playlistId) {
      return NextResponse.json({ 
        error: 'Missing required parameters: sourceService, targetService, playlistId' 
      }, { status: 400 });
    }

    // Get source playlist tracks
    const tracks = await getPlaylistTracks(sourceService, playlistId, request);
    if (!tracks || tracks.length === 0) {
      return NextResponse.json({ 
        error: 'No tracks found in source playlist' 
      }, { status: 404 });
    }

    // Create playlist on target service
    const targetPlaylistId = await createPlaylist(targetService, {
      name: `Imported Playlist - ${new Date().toLocaleDateString()}`,
      description: `Transferred from ${sourceService} via Music Everywhere`,
    }, request);

    if (!targetPlaylistId) {
      return NextResponse.json({ 
        error: 'Failed to create playlist on target service' 
      }, { status: 500 });
    }

    // Add tracks to target playlist
    const results = await addTracksToPlaylist(targetService, targetPlaylistId, tracks, request);

    return NextResponse.json({
      success: true,
      targetPlaylistId,
      totalTracks: tracks.length,
      addedTracks: results.added,
      failedTracks: results.failed,
      errors: results.errors,
    });

  } catch (error) {
    console.error('Transfer error:', error);
    return NextResponse.json({ 
      error: 'Transfer failed', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  }
}

async function getPlaylistTracks(service: string, playlistId: string, request: NextRequest) {
  try {
    if (service === 'spotify') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with Spotify');

      const response = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });

      if (!response.ok) throw new Error('Failed to fetch Spotify tracks');
      const data = await response.json();

      return data.items.map((item: any) => ({
        name: item.track.name,
        artist: item.track.artists.map((a: any) => a.name).join(', '),
        album: item.track.album.name,
        duration: item.track.duration_ms,
        isrc: item.track.external_ids?.isrc,
      }));
    }

    if (service === 'deezer') {
      const deezerToken = request.cookies.get('deezer_token')?.value;
      if (!deezerToken) throw new Error('Not authenticated with Deezer');

      const isJWT = deezerToken.includes('.');
      let response;
      
      if (isJWT) {
        response = await fetch(`https://api.deezer.com/playlist/${playlistId}/tracks`, {
          headers: { 'Authorization': `Bearer ${deezerToken}` }
        });
      } else {
        response = await fetch(`https://api.deezer.com/playlist/${playlistId}/tracks?access_token=${deezerToken}`);
      }

      if (!response.ok) throw new Error('Failed to fetch Deezer tracks');
      const data = await response.json();

      return data.data.map((track: any) => ({
        name: track.title,
        artist: track.artist.name,
        album: track.album.title,
        duration: track.duration * 1000, // Convert to milliseconds
        isrc: track.isrc,
      }));
    }

    if (service === 'youtube') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with YouTube');

      const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=50`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });

      if (!response.ok) throw new Error('Failed to fetch YouTube tracks');
      const data = await response.json();

      return data.items.map((item: any) => ({
        name: item.snippet.title,
        artist: item.snippet.videoOwnerChannelTitle || 'Unknown Artist',
        album: 'Unknown Album',
        duration: 0, // YouTube doesn't provide duration in playlist items
        videoId: item.snippet.resourceId.videoId,
      }));
    }

    throw new Error(`Unsupported source service: ${service}`);
  } catch (error) {
    console.error(`Error getting tracks from ${service}:`, error);
    return [];
  }
}

async function createPlaylist(service: string, playlistData: any, request: NextRequest) {
  try {
    if (service === 'spotify') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with Spotify');

      // Get user ID first
      const userResponse = await fetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      
      if (!userResponse.ok) throw new Error('Failed to get Spotify user');
      const userData = await userResponse.json();

      // Create playlist
      const response = await fetch(`https://api.spotify.com/v1/users/${userData.id}/playlists`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: playlistData.name,
          description: playlistData.description,
          public: false,
        }),
      });

      if (!response.ok) throw new Error('Failed to create Spotify playlist');
      const playlist = await response.json();
      return playlist.id;
    }

    if (service === 'youtube') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with YouTube');

      console.log('Creating YouTube playlist with token:', session.accessToken ? 'Present' : 'Missing');

      const response = await fetch('https://www.googleapis.com/youtube/v3/playlists?part=snippet,status', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          snippet: {
            title: playlistData.name,
            description: playlistData.description,
          },
          status: {
            privacyStatus: 'private',
          },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('YouTube API error:', response.status, errorText);
        throw new Error(`Failed to create YouTube playlist: ${response.status} - ${errorText}`);
      }
      
      const playlist = await response.json();
      console.log('Created YouTube playlist:', playlist.id);
      return playlist.id;
    }

    throw new Error(`Creating playlists not supported for ${service}`);
  } catch (error) {
    console.error(`Error creating playlist on ${service}:`, error);
    return null;
  }
}

async function addTracksToPlaylist(service: string, playlistId: string, tracks: any[], request: NextRequest) {
  const results = { added: 0, failed: 0, errors: [] as string[] };

  try {
    if (service === 'spotify') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with Spotify');

      for (const track of tracks) {
        try {
          // Search for track on Spotify
          const searchQuery = `track:"${track.name}" artist:"${track.artist}"`;
          const searchResponse = await fetch(
            `https://api.spotify.com/v1/search?q=${encodeURIComponent(searchQuery)}&type=track&limit=1`,
            { headers: { Authorization: `Bearer ${session.accessToken}` } }
          );

          if (!searchResponse.ok) {
            results.failed++;
            continue;
          }

          const searchData = await searchResponse.json();
          if (searchData.tracks.items.length === 0) {
            results.failed++;
            results.errors.push(`Track not found: ${track.name} by ${track.artist}`);
            continue;
          }

          const spotifyTrack = searchData.tracks.items[0];

          // Add track to playlist
          const addResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              uris: [spotifyTrack.uri],
            }),
          });

          if (addResponse.ok) {
            results.added++;
          } else {
            results.failed++;
            results.errors.push(`Failed to add: ${track.name} by ${track.artist}`);
          }

          // Rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          results.failed++;
          results.errors.push(`Error processing: ${track.name} by ${track.artist}`);
        }
      }
    }

    if (service === 'youtube') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with YouTube');

      for (const track of tracks) {
        try {
          // Search for track on YouTube
          const searchQuery = `${track.name} ${track.artist}`;
          const searchResponse = await fetch(
            `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(searchQuery)}&maxResults=1&key=${process.env.GOOGLE_API_KEY}`,
            { headers: { Authorization: `Bearer ${session.accessToken}` } }
          );

          if (!searchResponse.ok) {
            results.failed++;
            continue;
          }

          const searchData = await searchResponse.json();
          if (!searchData.items || searchData.items.length === 0) {
            results.failed++;
            results.errors.push(`Video not found: ${track.name} by ${track.artist}`);
            continue;
          }

          const videoId = searchData.items[0].id.videoId;

          // Add video to playlist
          const addResponse = await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              snippet: {
                playlistId: playlistId,
                resourceId: {
                  kind: 'youtube#video',
                  videoId: videoId,
                },
              },
            }),
          });

          if (addResponse.ok) {
            results.added++;
          } else {
            results.failed++;
            results.errors.push(`Failed to add: ${track.name} by ${track.artist}`);
          }

          // Rate limiting
          await new Promise(resolve => setTimeout(resolve, 200));
        } catch (error) {
          results.failed++;
          results.errors.push(`Error processing: ${track.name} by ${track.artist}`);
        }
      }
    }

    return results;
  } catch (error) {
    console.error(`Error adding tracks to ${service}:`, error);
    results.errors.push(`Failed to add tracks: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return results;
  }
}