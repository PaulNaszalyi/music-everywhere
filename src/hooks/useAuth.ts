'use client';

import { useState, useEffect } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { MusicService, ServiceConnection, Playlist } from '@/types';

export function useAuth() {
  const { data: session, status } = useSession();
  const [authStatus, setAuthStatus] = useState<{
    spotify: ServiceConnection;
    deezer: ServiceConnection;
    youtube: ServiceConnection;
  }>({
    spotify: { service: 'spotify', isConnected: false },
    deezer: { service: 'deezer', isConnected: false },
    youtube: { service: 'youtube', isConnected: false },
  });

  // Check authentication status on mount and session changes
  useEffect(() => {
    checkAuthStatus();
  }, [session]);

  const checkAuthStatus = async () => {
    try {
      const response = await fetch('/api/auth/status');
      if (response.ok) {
        const data = await response.json();
        setAuthStatus({
          spotify: {
            service: 'spotify',
            isConnected: data.spotify.isConnected,
            userInfo: data.spotify.userInfo ? {
              displayName: data.spotify.userInfo.displayName,
              email: data.spotify.userInfo.email,
              profileImageUrl: data.spotify.userInfo.profileImageUrl,
            } : undefined,
          },
          deezer: {
            service: 'deezer',
            isConnected: data.deezer.isConnected,
            userInfo: data.deezer.userInfo ? {
              displayName: data.deezer.userInfo.name,
              email: data.deezer.userInfo.email,
              profileImageUrl: data.deezer.userInfo.picture,
            } : undefined,
          },
          youtube: {
            service: 'youtube',
            isConnected: data.youtube.isConnected,
            userInfo: data.youtube.userInfo ? {
              displayName: data.youtube.userInfo.displayName,
              email: data.youtube.userInfo.email,
              profileImageUrl: data.youtube.userInfo.profileImageUrl,
            } : undefined,
          },
        });
      }
    } catch (error) {
      console.error('Failed to check auth status:', error);
    }
  };

  const connectService = async (service: MusicService, deezerToken?: string) => {
    if (service === 'spotify') {
      await signIn('spotify', { callbackUrl: window.location.origin });
    } else if (service === 'youtube') {
      await signIn('google', { callbackUrl: window.location.origin });
    } else if (service === 'deezer') {
      if (deezerToken) {
        // Use manual token
        const response = await fetch('/api/auth/deezer/manual', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: deezerToken }),
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to authenticate with Deezer');
        }
        
        await checkAuthStatus();
      } else {
        // Fallback to OAuth (which won't work currently due to Deezer restrictions)
        window.location.href = '/api/auth/deezer?action=login';
      }
    }
  };

  const disconnectService = async (service: MusicService) => {
    if (service === 'spotify' || service === 'youtube') {
      await signOut({ redirect: false });
    } else if (service === 'deezer') {
      await fetch('/api/auth/deezer/manual', {
        method: 'DELETE',
      });
    }
    await checkAuthStatus();
  };

  const getPlaylists = async (service: MusicService): Promise<Playlist[]> => {
    try {
      const response = await fetch(`/api/playlists?service=${service}`);
      if (!response.ok) {
        const errorData = await response.json();
        
        // Handle Deezer token expiration
        if (service === 'deezer' && errorData.tokenExpired) {
          // Clear the expired token
          await disconnectService('deezer');
          throw new Error('Deezer token expired. Please reconnect to Deezer.');
        }
        
        throw new Error(errorData.error || `Failed to fetch ${service} playlists`);
      }
      const playlists = await response.json();
      
      // Transform the API response to match our Playlist interface
      return playlists.map((playlist: any) => ({
        ...playlist,
        tracks: [], // We'll load tracks separately when needed
      }));
    } catch (error) {
      console.error(`Error fetching ${service} playlists:`, error);
      throw error; // Re-throw to let the UI handle it
    }
  };

  return {
    authStatus,
    connectService,
    disconnectService,
    getPlaylists,
    isLoading: status === 'loading',
    checkAuthStatus,
  };
}