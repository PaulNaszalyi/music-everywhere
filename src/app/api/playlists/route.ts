import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const service = searchParams.get('service');

  if (!service) {
    return NextResponse.json({ error: 'Service parameter required' }, { status: 400 });
  }

  try {
    if (service === 'spotify') {
      const session = await getServerSession();
      if (!session?.accessToken) {
        return NextResponse.json({ error: 'Not authenticated with Spotify' }, { status: 401 });
      }

      const response = await fetch('https://api.spotify.com/v1/me/playlists?limit=50', {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch Spotify playlists');
      }

      const data = await response.json();
      const playlists = data.items.map((playlist: any) => ({
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        service: 'spotify',
        imageUrl: playlist.images?.[0]?.url,
        isPublic: playlist.public,
        trackCount: playlist.tracks.total,
      }));

      return NextResponse.json(playlists);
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
        response = await fetch('https://api.deezer.com/user/me/playlists', {
          headers: {
            'Authorization': `Bearer ${deezerToken}`,
            'Content-Type': 'application/json'
          }
        });
      } else {
        // Use query parameter for traditional access tokens
        response = await fetch(`https://api.deezer.com/user/me/playlists?access_token=${deezerToken}`);
      }
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Deezer API error:', response.status, errorText);
        throw new Error(`Failed to fetch Deezer playlists: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.error) {
        console.error('Deezer API error response:', data.error);
        // Handle token expiration specifically
        if (data.error.type === 'OAuth2Exception' && data.error.message.includes('active access token')) {
          return NextResponse.json({ 
            error: 'Deezer token expired. Please reconnect to Deezer with a new token.',
            tokenExpired: true 
          }, { status: 401 });
        }
        throw new Error(`Deezer API error: ${data.error.message || data.error.type}`);
      }

      // console.log('Deezer API response structure:', JSON.stringify(data, null, 2));
      
      // Handle different response structures
      const playlistsData = data.data || data || [];
      const playlists = playlistsData.map((playlist: any) => ({
        id: playlist.id.toString(),
        name: playlist.title,
        description: playlist.description,
        service: 'deezer',
        imageUrl: playlist.picture_medium || playlist.picture_small || null,
        isPublic: playlist.public,
        trackCount: playlist.nb_tracks,
      }));

      return NextResponse.json(playlists);
    }

    if (service === 'youtube') {
      const session = await getServerSession();
      if (!session?.accessToken || session.provider !== 'google') {
        return NextResponse.json({ error: 'Not authenticated with YouTube' }, { status: 401 });
      }

      const response = await fetch('https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50', {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch YouTube playlists');
      }

      const data = await response.json();
      const playlists = data.items?.map((playlist: any) => ({
        id: playlist.id,
        name: playlist.snippet.title,
        description: playlist.snippet.description,
        service: 'youtube',
        imageUrl: playlist.snippet.thumbnails?.medium?.url,
        isPublic: playlist.status?.privacyStatus === 'public',
        trackCount: playlist.contentDetails.itemCount,
      })) || [];

      return NextResponse.json(playlists);
    }

    return NextResponse.json({ error: 'Unsupported service' }, { status: 400 });
  } catch (error) {
    console.error(`Error fetching ${service} playlists:`, error);
    return NextResponse.json({ error: `Failed to fetch ${service} playlists` }, { status: 500 });
  }
}