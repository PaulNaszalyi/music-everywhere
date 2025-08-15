import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/route';

export async function POST(request: NextRequest) {
  try {
    const { sourceService, targetService, playlistId, queueId, jobId, resumeFromTrack = 0 } = await request.json();

    if (!sourceService || !targetService || !playlistId) {
      return NextResponse.json({ 
        error: 'Missing required parameters: sourceService, targetService, playlistId' 
      }, { status: 400 });
    }

    // Create a readable stream for Server-Sent Events
    const encoder = new TextEncoder();
    
    const stream = new ReadableStream({
      async start(controller) {
        const sendUpdate = (data: any) => {
          const formattedData = `data: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(formattedData));
        };

        try {
          // Send initial status
          sendUpdate({ 
            status: 'started', 
            message: 'Starting transfer...',
            progress: 0,
            currentTrack: 0,
            totalTracks: 0,
            timeElapsed: 0,
            estimatedTimeRemaining: 0
          });

          const startTime = Date.now();

          // Get source playlist tracks
          sendUpdate({ 
            status: 'fetching', 
            message: `Fetching tracks from ${sourceService}...`,
            progress: 5 
          });

          const tracks = await getPlaylistTracks(sourceService, playlistId, request);
          if (!tracks || tracks.length === 0) {
            sendUpdate({ 
              status: 'error', 
              message: 'No tracks found in source playlist',
              error: 'No tracks found' 
            });
            controller.close();
            return;
          }

          const totalTracks = tracks.length;
          sendUpdate({ 
            status: 'tracks_fetched', 
            message: `Found ${totalTracks} tracks`,
            progress: 10,
            totalTracks 
          });

          // Create playlist on target service
          sendUpdate({ 
            status: 'creating_playlist', 
            message: `Creating playlist on ${targetService}...`,
            progress: 15 
          });

          const targetPlaylistId = await createPlaylist(targetService, {
            name: `Imported from ${sourceService} - ${new Date().toLocaleDateString()}`,
            description: `Transferred from ${sourceService} via Music Everywhere`,
          }, request, sendUpdate);

          // createPlaylist now throws errors instead of returning null

          sendUpdate({ 
            status: 'playlist_created', 
            message: `Playlist created successfully`,
            progress: 20,
            targetPlaylistId 
          });

          // Add tracks to target playlist with detailed progress
          const results = await addTracksToPlaylist(
            targetService, 
            targetPlaylistId, 
            tracks, 
            request, 
            (currentTrack: number, track: any, success: boolean, error?: string) => {
              const progress = 20 + (currentTrack / totalTracks) * 75; // 20-95%
              const timeElapsed = Date.now() - startTime;
              const avgTimePerTrack = timeElapsed / currentTrack;
              const remainingTracks = totalTracks - currentTrack;
              const estimatedTimeRemaining = Math.round(avgTimePerTrack * remainingTracks / 1000); // in seconds

              sendUpdate({
                status: 'processing',
                message: success 
                  ? `✅ Added: ${track.name} by ${track.artist}`
                  : `❌ Failed: ${track.name} by ${track.artist} - ${error}`,
                progress: Math.round(progress),
                currentTrack,
                totalTracks,
                timeElapsed: Math.round(timeElapsed / 1000),
                estimatedTimeRemaining,
                trackName: track.name,
                trackArtist: track.artist,
                success,
                error
              });
            }
          );

          // Send final results
          const successRate = Math.round((results.added / totalTracks) * 100);
          sendUpdate({
            status: 'completed',
            message: `Transfer completed! ${results.added}/${totalTracks} tracks added (${successRate}% success rate)`,
            progress: 100,
            currentTrack: totalTracks,
            totalTracks,
            timeElapsed: Math.round((Date.now() - startTime) / 1000),
            estimatedTimeRemaining: 0,
            results: {
              targetPlaylistId,
              totalTracks,
              addedTracks: results.added,
              failedTracks: results.failed,
              errors: results.errors,
              successRate
            }
          });

          controller.close();

        } catch (error) {
          console.error('Stream transfer error:', error);
          
          const errorMessage = error instanceof Error ? error.message : 'Transfer failed';
          const isQuotaError = errorMessage.includes('quota exceeded');
          
          // If it's a quota error and we have queue info, mark as quota_exceeded
          if (isQuotaError && queueId && jobId) {
            sendUpdate({ 
              status: 'quota_exceeded', 
              message: `${errorMessage}. Transfer paused - you can resume later.`, 
              error: errorMessage,
              queueId,
              jobId,
              resumable: true
            });
          } else {
            sendUpdate({ 
              status: 'error', 
              message: errorMessage, 
              error: errorMessage 
            });
          }
          
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });

  } catch (error) {
    console.error('Transfer stream error:', error);
    return NextResponse.json({ 
      error: 'Transfer failed', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  }
}

// Helper functions (adapted from the original transfer route)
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
        duration: track.duration * 1000,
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
        duration: 0,
        videoId: item.snippet.resourceId.videoId,
      }));
    }

    throw new Error(`Unsupported source service: ${service}`);
  } catch (error) {
    console.error(`Error getting tracks from ${service}:`, error);
    return [];
  }
}

async function createPlaylist(service: string, playlistData: any, request: NextRequest, sendUpdate: Function) {
  try {
    if (service === 'spotify') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with Spotify');

      const userResponse = await fetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      
      if (!userResponse.ok) throw new Error('Failed to get Spotify user');
      const userData = await userResponse.json();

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
        
        if (response.status === 403) {
          try {
            const errorData = JSON.parse(errorText);
            // Check for quota exceeded in multiple possible fields
            const isQuotaError = errorData.error?.reason === 'quotaExceeded' || 
                               errorData.error?.errors?.some((err: any) => err.reason === 'quotaExceeded') ||
                               errorText.includes('quota');
            
            if (isQuotaError) {
              throw new Error('YouTube API quota exceeded. Please try again tomorrow or contact support to increase your quota.');
            }
          } catch (parseError) {
            // If JSON parsing fails, still check if it's a quota error based on status code and text
            if (errorText.includes('quota')) {
              throw new Error('YouTube API quota exceeded. Please try again tomorrow or contact support to increase your quota.');
            }
          }
        }
        
        throw new Error(`Failed to create YouTube playlist: ${response.status} - ${errorText}`);
      }
      
      const playlist = await response.json();
      return playlist.id;
    }

    throw new Error(`Creating playlists not supported for ${service}`);
  } catch (error) {
    console.error(`Error creating playlist on ${service}:`, error);
    // Re-throw the error instead of returning null so the specific error message gets preserved
    throw error;
  }
}

// Optimized playlist insertion with batch operations
// - Spotify: Search in batches, then bulk insert up to 100 tracks per request
// - YouTube: Search in batches, then use HTTP batch requests (5 inserts per batch)
// This significantly reduces API calls and improves quota efficiency
async function addTracksToPlaylist(
  service: string, 
  playlistId: string, 
  tracks: any[], 
  request: NextRequest,
  onProgress: (currentTrack: number, track: any, success: boolean, error?: string) => void
) {
  const results = { added: 0, failed: 0, errors: [] as string[] };

  try {
    if (service === 'spotify') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with Spotify');

      // Search tracks in larger batches, then add them in bulk
      const SEARCH_BATCH_SIZE = 10;
      const foundTracks: { track: any, uri: string }[] = [];
      
      // Phase 1: Search for all tracks in batches
      for (let batchStart = 0; batchStart < tracks.length; batchStart += SEARCH_BATCH_SIZE) {
        const batch = tracks.slice(batchStart, batchStart + SEARCH_BATCH_SIZE);
        
        const searchPromises = batch.map(async (track, batchIndex) => {
          const trackIndex = batchStart + batchIndex;
          try {
            const searchQuery = `track:"${track.name}" artist:"${track.artist}"`;
            const searchResponse = await fetch(
              `https://api.spotify.com/v1/search?q=${encodeURIComponent(searchQuery)}&type=track&limit=1`,
              { headers: { Authorization: `Bearer ${session.accessToken}` } }
            );

            if (!searchResponse.ok) {
              results.failed++;
              onProgress(trackIndex + 1, track, false, 'Search request failed');
              return null;
            }

            const searchData = await searchResponse.json();
            if (searchData.tracks.items.length === 0) {
              results.failed++;
              results.errors.push(`Track not found: ${track.name} by ${track.artist}`);
              onProgress(trackIndex + 1, track, false, 'Track not found');
              return null;
            }

            const spotifyTrack = searchData.tracks.items[0];
            onProgress(trackIndex + 1, track, true, 'Found track');
            return { track, uri: spotifyTrack.uri };
          } catch (error) {
            results.failed++;
            results.errors.push(`Error searching: ${track.name} by ${track.artist}`);
            onProgress(trackIndex + 1, track, false, 'Search error');
            return null;
          }
        });

        const batchResults = await Promise.all(searchPromises);
        foundTracks.push(...batchResults.filter(Boolean));
        
        // Delay between search batches
        if (batchStart + SEARCH_BATCH_SIZE < tracks.length) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }

      // Phase 2: Add tracks in bulk (Spotify supports up to 100 tracks per request)
      const BULK_ADD_SIZE = 100;
      for (let i = 0; i < foundTracks.length; i += BULK_ADD_SIZE) {
        const chunk = foundTracks.slice(i, i + BULK_ADD_SIZE);
        const uris = chunk.map(item => item.uri);
        
        try {
          const addResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              uris: uris,
            }),
          });

          if (addResponse.ok) {
            results.added += chunk.length;
            // Update progress for the bulk operation
            chunk.forEach((item, index) => {
              onProgress(results.added - chunk.length + index + 1, item.track, true, 'Added to playlist');
            });
          } else {
            results.failed += chunk.length;
            chunk.forEach(item => {
              results.errors.push(`Failed to add: ${item.track.name} by ${item.track.artist}`);
            });
          }
        } catch (error) {
          results.failed += chunk.length;
          chunk.forEach(item => {
            results.errors.push(`Error adding: ${item.track.name} by ${item.track.artist}`);
          });
        }
        
        // Delay between bulk add operations
        if (i + BULK_ADD_SIZE < foundTracks.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }

    if (service === 'youtube') {
      const session = await getServerSession(authOptions);
      if (!session?.accessToken) throw new Error('Not authenticated with YouTube');

      // YouTube optimization: Search in larger batches, then use HTTP batch for inserts
      const SEARCH_BATCH_SIZE = 5; // Conservative due to quota costs
      const foundVideos: { track: any, videoId: string }[] = [];
      
      // Phase 1: Search for all videos in batches
      for (let batchStart = 0; batchStart < tracks.length; batchStart += SEARCH_BATCH_SIZE) {
        const batch = tracks.slice(batchStart, batchStart + SEARCH_BATCH_SIZE);
        
        const searchPromises = batch.map(async (track, batchIndex) => {
          const trackIndex = batchStart + batchIndex;
          try {
            const searchQuery = `${track.name} ${track.artist}`;
            const searchResponse = await fetch(
              `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(searchQuery)}&maxResults=1`,
              { headers: { Authorization: `Bearer ${session.accessToken}` } }
            );

            if (!searchResponse.ok) {
              results.failed++;
              if (searchResponse.status === 403) {
                onProgress(trackIndex + 1, track, false, 'YouTube API quota exceeded');
                throw new Error('YouTube API quota exceeded'); // Stop processing
              } else {
                onProgress(trackIndex + 1, track, false, 'Search request failed');
              }
              return null;
            }

            const searchData = await searchResponse.json();
            if (!searchData.items || searchData.items.length === 0) {
              results.failed++;
              results.errors.push(`Video not found: ${track.name} by ${track.artist}`);
              onProgress(trackIndex + 1, track, false, 'Video not found');
              return null;
            }

            const videoId = searchData.items[0].id.videoId;
            onProgress(trackIndex + 1, track, true, 'Found video');
            return { track, videoId };
          } catch (error) {
            results.failed++;
            results.errors.push(`Error searching: ${track.name} by ${track.artist}`);
            onProgress(trackIndex + 1, track, false, 'Search error');
            if (error instanceof Error && error.message.includes('quota exceeded')) {
              throw error; // Propagate quota errors
            }
            return null;
          }
        });

        try {
          const batchResults = await Promise.all(searchPromises);
          foundVideos.push(...batchResults.filter(Boolean));
        } catch (error) {
          if (error instanceof Error && error.message.includes('quota exceeded')) {
            throw error; // Stop entire operation on quota exceeded
          }
        }
        
        // Delay between search batches - YouTube has lower limits
        if (batchStart + SEARCH_BATCH_SIZE < tracks.length) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }

      // Phase 2: Add videos using HTTP batch requests (still 50 quota per insert, but fewer HTTP calls)
      const BATCH_INSERT_SIZE = 5; // Conservative batch size for inserts
      for (let i = 0; i < foundVideos.length; i += BATCH_INSERT_SIZE) {
        const chunk = foundVideos.slice(i, i + BATCH_INSERT_SIZE);
        
        // Create batch request body (multipart/mixed format for Google APIs)
        const boundary = `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        let batchBody = '';
        
        chunk.forEach((item, index) => {
          const requestBody = JSON.stringify({
            snippet: {
              playlistId: playlistId,
              resourceId: {
                kind: 'youtube#video',
                videoId: item.videoId,
              },
            },
          });
          
          batchBody += `--${boundary}\r\n`;
          batchBody += `Content-Type: application/http\r\n`;
          batchBody += `Content-ID: ${index + 1}\r\n\r\n`;
          batchBody += `POST /youtube/v3/playlistItems?part=snippet\r\n`;
          batchBody += `Content-Type: application/json\r\n\r\n`;
          batchBody += `${requestBody}\r\n`;
        });
        batchBody += `--${boundary}--\r\n`;

        try {
          const batchResponse = await fetch('https://www.googleapis.com/batch/youtube/v3', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.accessToken}`,
              'Content-Type': `multipart/mixed; boundary=${boundary}`,
            },
            body: batchBody,
          });

          if (batchResponse.ok) {
            const batchResult = await batchResponse.text();
            // Parse batch response - each successful insert adds to results.added
            const successCount = (batchResult.match(/HTTP\/1\.1 200/g) || []).length;
            results.added += successCount;
            
            // Update progress for successful additions
            chunk.slice(0, successCount).forEach((item, index) => {
              onProgress(results.added - successCount + index + 1, item.track, true, 'Added to playlist');
            });
            
            // Handle failed items
            const failedCount = chunk.length - successCount;
            if (failedCount > 0) {
              results.failed += failedCount;
              chunk.slice(successCount).forEach(item => {
                results.errors.push(`Batch insert failed: ${item.track.name} by ${item.track.artist}`);
              });
            }
          } else {
            // Entire batch failed
            results.failed += chunk.length;
            chunk.forEach(item => {
              results.errors.push(`Batch request failed: ${item.track.name} by ${item.track.artist}`);
            });
          }
        } catch (error) {
          results.failed += chunk.length;
          chunk.forEach(item => {
            results.errors.push(`Error in batch insert: ${item.track.name} by ${item.track.artist}`);
          });
        }
        
        // Longer delay between batch inserts for YouTube
        if (i + BATCH_INSERT_SIZE < foundVideos.length) {
          await new Promise(resolve => setTimeout(resolve, 500));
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