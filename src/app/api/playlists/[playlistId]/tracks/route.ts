import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

export async function GET(
  request: NextRequest,
  { params }: { params: { playlistId: string } }
) {
  const searchParams = request.nextUrl.searchParams;
  const service = searchParams.get('service');
  const playlistId = params.playlistId;

  if (!service || !playlistId) {
    return NextResponse.json({ error: 'Service and playlist ID required' }, { status: 400 });
  }

  try {
    if (service === 'spotify') {
      const session = await getServerSession();
      if (!session?.accessToken) {
        return NextResponse.json({ error: 'Not authenticated with Spotify' }, { status: 401 });
      }

      const response = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=50`, {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch Spotify tracks');
      }

      const data = await response.json();
      const tracks = data.items
        .filter((item: any) => item.track && item.track.type === 'track')
        .map((item: any) => ({
          id: item.track.id,
          name: item.track.name,
          artist: item.track.artists.map((a: any) => a.name).join(', '),
          album: item.track.album.name,
          duration: item.track.duration_ms,
          imageUrl: item.track.album.images?.[0]?.url,
          isrc: item.track.external_ids?.isrc,
          previewUrl: item.track.preview_url,
        }));

      return NextResponse.json(tracks);
    }

    if (service === 'deezer') {
      const deezerToken = request.cookies.get('deezer_token')?.value;
      if (!deezerToken) {
        return NextResponse.json({ error: 'Not authenticated with Deezer' }, { status: 401 });
      }

      // Check if it's a JWT token (contains dots)
      const isJWT = deezerToken.includes('.');
      
      let response;
      if (isJWT) {
        // Use Authorization header for JWT tokens
        response = await fetch(`https://api.deezer.com/playlist/${playlistId}/tracks`, {
          headers: {
            'Authorization': `Bearer ${deezerToken}`,
            'Content-Type': 'application/json'
          }
        });
      } else {
        // Use query parameter for traditional access tokens
        response = await fetch(`https://api.deezer.com/playlist/${playlistId}/tracks?access_token=${deezerToken}`);
      }
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Deezer API error:', response.status, errorText);
        throw new Error(`Failed to fetch Deezer tracks: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.error) {
        console.error('Deezer API error response:', data.error);
        throw new Error(`Deezer API error: ${data.error.message || data.error.type}`);
      }

      const tracks = data.data.map((track: any) => ({
        id: track.id.toString(),
        name: track.title,
        artist: track.artist.name,
        album: track.album.title,
        duration: track.duration * 1000, // Convert to milliseconds
        imageUrl: track.album.cover_medium,
        isrc: track.isrc,
        previewUrl: track.preview,
      }));

      return NextResponse.json(tracks);
    }

    if (service === 'youtube') {
      const session = await getServerSession();
      if (!session?.accessToken || session.provider !== 'google') {
        return NextResponse.json({ error: 'Not authenticated with YouTube' }, { status: 401 });
      }

      const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=50`, {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch YouTube tracks');
      }

      const data = await response.json();
      const tracks = data.items?.map((item: any) => ({
        id: item.snippet.resourceId.videoId,
        name: item.snippet.title,
        artist: item.snippet.videoOwnerChannelTitle || 'Unknown Artist',
        album: 'YouTube Video',
        duration: 0, // YouTube doesn't provide duration in playlist items
        imageUrl: item.snippet.thumbnails?.medium?.url,
        videoId: item.snippet.resourceId.videoId,
      })) || [];

      return NextResponse.json(tracks);
    }

    return NextResponse.json({ error: 'Unsupported service' }, { status: 400 });
  } catch (error) {
    console.error(`Error fetching ${service} tracks:`, error);
    return NextResponse.json({ error: `Failed to fetch ${service} tracks` }, { status: 500 });
  }
}