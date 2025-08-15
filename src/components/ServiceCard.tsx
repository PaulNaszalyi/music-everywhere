'use client';

import { MusicService, ServiceConnection } from '@/types';

interface ServiceCardProps {
  service: MusicService;
  isConnected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  userInfo?: ServiceConnection['userInfo'];
}

const serviceConfig = {
  spotify: {
    name: 'Spotify',
    gradientFrom: 'from-green-400',
    gradientTo: 'to-green-600',
    icon: '🎵',
    description: 'Connect your Spotify account to access your playlists',
  },
  deezer: {
    name: 'Deezer',
    gradientFrom: 'from-orange-400',
    gradientTo: 'to-orange-600',
    icon: '🎶',
    description: 'Connect your Deezer account to access your playlists',
  },
  youtube: {
    name: 'YouTube Music',
    gradientFrom: 'from-red-400',
    gradientTo: 'to-red-600',
    icon: '📺',
    description: 'Connect your YouTube Music account to access your playlists',
  },
};

export default function ServiceCard({ service, isConnected, onConnect, onDisconnect, userInfo }: ServiceCardProps) {
  const config = serviceConfig[service];

  return (
    <div className="bg-white rounded-2xl shadow-warm-lg p-6 border border-gray-100 hover:shadow-warm-xl transition-all duration-300">
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-start space-x-4">
          <div className={`w-14 h-14 bg-gradient-to-br ${config.gradientFrom} ${config.gradientTo} rounded-xl flex items-center justify-center text-white text-2xl shadow-lg`}>
            {config.icon}
          </div>
          <div className="flex-grow">
            <h3 className="text-xl font-bold text-gray-900 mb-1">{config.name}</h3>
            {isConnected && userInfo ? (
              <div className="space-y-1">
                <div className="font-semibold text-gray-800">
                  {userInfo.displayName || userInfo.username || 'Connected User'}
                </div>
                {userInfo.email && (
                  <div className="text-sm text-gray-600">{userInfo.email}</div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-600 leading-relaxed">{config.description}</p>
            )}
          </div>
        </div>
        <div className="flex-shrink-0">
          {isConnected ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-accent-100 text-accent-800">
              ✅ Connected
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
              ❌ Not Connected
            </span>
          )}
        </div>
      </div>
      
      <div className="flex justify-end">
        {isConnected ? (
          <button
            onClick={onDisconnect}
            className="px-6 py-2.5 text-sm font-semibold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 hover:text-red-700 transition-all duration-200 border border-red-200"
          >
            Disconnect
          </button>
        ) : (
          <button
            onClick={onConnect}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-gradient-accent rounded-xl hover:shadow-warm transition-all duration-200 transform hover:scale-105"
          >
            Connect {config.name}
          </button>
        )}
      </div>
    </div>
  );
}