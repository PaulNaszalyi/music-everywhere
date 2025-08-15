'use client';

import { Playlist } from '@/types';
import Image from 'next/image';

interface PlaylistCardProps {
  playlist: Playlist;
  isSelected?: boolean;
  onSelect?: (playlist: Playlist) => void;
}

const serviceIcons = {
  spotify: '🎵',
  deezer: '🎶',
  youtube: '📺',
};

const serviceColors = {
  spotify: 'bg-green-100 text-green-800',
  deezer: 'bg-orange-100 text-orange-800',
  youtube: 'bg-red-100 text-red-800',
};

export default function PlaylistCard({ playlist, isSelected = false, onSelect }: PlaylistCardProps) {
  const handleClick = () => {
    if (onSelect) {
      onSelect(playlist);
    }
  };

  return (
    <div 
      className={`group relative bg-white rounded-2xl shadow-warm p-6 border-2 cursor-pointer transition-all duration-300 hover:shadow-warm-lg hover:scale-105 ${
        isSelected 
          ? 'border-primary-300 bg-gradient-card shadow-warm' 
          : 'border-gray-200 hover:border-primary-200'
      }`}
      onClick={handleClick}
    >
      {/* Selection Indicator */}
      {isSelected && (
        <div className="absolute -top-3 -right-3 w-8 h-8 bg-primary-300 rounded-full flex items-center justify-center shadow-warm">
          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        </div>
      )}

      <div className="flex items-start space-x-4">
        {/* Playlist Image/Icon */}
        <div className="flex-shrink-0">
          {playlist.imageUrl && playlist.imageUrl.startsWith('http') && !playlist.imageUrl.includes('/api/') ? (
            <Image
              src={playlist.imageUrl}
              alt={playlist.name}
              width={64}
              height={64}
              className="rounded-xl object-cover shadow-md"
              onError={(e) => {
                console.warn('Failed to load image:', playlist.imageUrl);
                // Hide the image on error
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <div className={`w-16 h-16 rounded-xl flex items-center justify-center shadow-md transition-all duration-300 ${
              isSelected 
                ? 'bg-primary-200 text-primary-700' 
                : 'bg-accent-100 text-accent-700 group-hover:bg-primary-100'
            }`}>
              <span className="text-2xl">{serviceIcons[playlist.service]}</span>
            </div>
          )}
        </div>
        
        {/* Playlist Info */}
        <div className="flex-grow min-w-0">
          <h3 className="text-lg font-bold text-gray-900 truncate mb-1">{playlist.name}</h3>
          {playlist.description && (
            <p className="text-sm text-gray-600 mb-3 line-clamp-2 leading-relaxed">{playlist.description}</p>
          )}
          
          {/* Metadata */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center px-2 py-1 rounded-full bg-warm-100 text-warm-800 font-medium">
              🎵 {playlist.trackCount || playlist.tracks.length} tracks
            </span>
            <span className={`inline-flex items-center px-2 py-1 rounded-full font-medium ${serviceColors[playlist.service]}`}>
              {serviceIcons[playlist.service]} {playlist.service}
            </span>
            {playlist.isPublic !== undefined && (
              <span className="inline-flex items-center px-2 py-1 rounded-full bg-gray-100 text-gray-700 font-medium">
                {playlist.isPublic ? '🌍 Public' : '🔒 Private'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Hover Effect Overlay */}
      <div className={`absolute inset-0 rounded-2xl transition-all duration-300 ${
        isSelected 
          ? 'bg-primary-300/5' 
          : 'bg-primary-300/0 group-hover:bg-primary-300/5'
      }`} />
    </div>
  );
}