'use client';

import { TransferJob } from '@/types';

interface TransferProgressProps {
  transferJob: TransferJob;
  onResumeTransfer?: (jobId: string) => void;
}

export default function TransferProgress({ transferJob, onResumeTransfer }: TransferProgressProps) {
  const getStatusStyle = () => {
    switch (transferJob.status) {
      case 'completed':
        return {
          color: 'text-accent-700',
          bg: 'bg-accent-100',
          icon: '✅',
          progressBg: 'bg-accent-200',
        };
      case 'failed':
        return {
          color: 'text-red-700',
          bg: 'bg-red-100',
          icon: '❌',
          progressBg: 'bg-red-200',
        };
      case 'quota_exceeded':
        return {
          color: 'text-orange-700',
          bg: 'bg-orange-100',
          icon: '⏰',
          progressBg: 'bg-orange-200',
        };
      case 'paused':
        return {
          color: 'text-yellow-700',
          bg: 'bg-yellow-100',
          icon: '⏸️',
          progressBg: 'bg-yellow-200',
        };
      case 'in_progress':
        return {
          color: 'text-primary-700',
          bg: 'bg-primary-100',
          icon: '⏳',
          progressBg: 'bg-gradient-accent',
        };
      default:
        return {
          color: 'text-gray-600',
          bg: 'bg-gray-100',
          icon: '⌛',
          progressBg: 'bg-gray-300',
        };
    }
  };

  const statusStyle = getStatusStyle();
  const successRate = transferJob.totalTracks > 0 ? (transferJob.matchedTracks / transferJob.totalTracks) * 100 : 0;

  return (
    <div className="bg-white rounded-2xl shadow-warm-lg p-6 border border-gray-100 hover:shadow-warm-xl transition-all duration-300">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className={`w-10 h-10 rounded-xl ${statusStyle.bg} flex items-center justify-center`}>
            <span className="text-lg">{statusStyle.icon}</span>
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">
              {transferJob.sourcePlaylist?.name || 'Playlist Transfer'}
            </h3>
            <p className="text-sm text-gray-600">
              From {transferJob.sourceService} to {transferJob.targetService}
            </p>
          </div>
        </div>
        <div className={`flex items-center space-x-2 ${statusStyle.color}`}>
          <span className={`px-3 py-1 rounded-full text-sm font-bold ${statusStyle.bg}`}>
            {transferJob.status.replace('_', ' ').toUpperCase()}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex justify-between text-sm font-medium text-gray-700 mb-2">
          <span>Transfer Progress</span>
          <span>{transferJob.progress}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
          <div 
            className={`h-3 rounded-full transition-all duration-500 ease-out ${statusStyle.progressBg} ${
              transferJob.status === 'in_progress' ? 'animate-pulse' : ''
            }`}
            style={{ width: `${transferJob.progress}%` }}
          />
        </div>
        
        {/* Current Status Message */}
        {transferJob.statusMessage && (
          <div className="mt-2 text-sm text-gray-600">
            <span className="font-medium">Status:</span> {transferJob.statusMessage}
          </div>
        )}
        
        {/* Current Track */}
        {transferJob.currentTrackName && transferJob.status === 'in_progress' && (
          <div className="mt-2 text-sm text-gray-600">
            <span className="font-medium">Processing:</span> {transferJob.currentTrackName}
          </div>
        )}
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="text-center p-3 bg-warm-50 rounded-xl">
          <div className="text-xl font-bold text-gray-900">{transferJob.totalTracks}</div>
          <div className="text-xs font-medium text-gray-600">Total Tracks</div>
        </div>
        <div className="text-center p-3 bg-accent-50 rounded-xl">
          <div className="text-xl font-bold text-accent-700">
            {transferJob.currentTrack ? `${transferJob.currentTrack}` : transferJob.matchedTracks}
          </div>
          <div className="text-xs font-medium text-gray-600">
            {transferJob.status === 'in_progress' ? 'Processed' : 'Added'}
          </div>
        </div>
        <div className="text-center p-3 bg-blue-50 rounded-xl">
          <div className="text-xl font-bold text-blue-700">
            {transferJob.timeElapsed ? `${Math.floor(transferJob.timeElapsed / 60)}:${String(transferJob.timeElapsed % 60).padStart(2, '0')}` : '0:00'}
          </div>
          <div className="text-xs font-medium text-gray-600">Elapsed</div>
        </div>
        <div className="text-center p-3 bg-purple-50 rounded-xl">
          <div className="text-xl font-bold text-purple-700">
            {transferJob.estimatedTimeRemaining && transferJob.status === 'in_progress' 
              ? `${Math.floor(transferJob.estimatedTimeRemaining / 60)}:${String(transferJob.estimatedTimeRemaining % 60).padStart(2, '0')}`
              : transferJob.status === 'completed' 
                ? `${Math.round(successRate)}%`
                : '--'
            }
          </div>
          <div className="text-xs font-medium text-gray-600">
            {transferJob.status === 'in_progress' ? 'Remaining' : 'Success Rate'}
          </div>
        </div>
      </div>

      {/* Playlist Info */}
      {transferJob.sourcePlaylist && (
        <div className="bg-warm-50 rounded-xl p-4 mb-4">
          <div className="flex items-center space-x-3">
            <span className="text-lg">🎵</span>
            <div>
              <div className="font-semibold text-gray-900">{transferJob.sourcePlaylist.name}</div>
              {transferJob.sourcePlaylist.description && (
                <div className="text-sm text-gray-600">{transferJob.sourcePlaylist.description}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Errors */}
      {transferJob.errors && transferJob.errors.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-red-600 font-semibold mb-3 flex items-center space-x-2 hover:text-red-700 transition-colors">
            <span className="text-lg">⚠️</span>
            <span>View Errors ({transferJob.errors.length})</span>
            <svg className="w-4 h-4 transition-transform group-open:rotate-180" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </summary>
          <div className="bg-red-50 rounded-xl p-4 border border-red-200 max-h-48 overflow-y-auto">
            <div className="space-y-2">
              {transferJob.errors.map((error, index) => (
                <div key={index} className="text-sm text-red-700 flex items-start space-x-2">
                  <span className="text-red-500 mt-0.5">•</span>
                  <span>{error}</span>
                </div>
              ))}
            </div>
          </div>
        </details>
      )}

      {/* Resume Button for Quota Exceeded */}
      {transferJob.status === 'quota_exceeded' && onResumeTransfer && (
        <div className="mt-4 p-4 bg-orange-50 rounded-xl border border-orange-200">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-orange-800 mb-1">Transfer Paused Due to API Quota</div>
              <div className="text-sm text-orange-700">
                You can resume this transfer when your API quota resets (usually after 24 hours).
              </div>
            </div>
            <button
              onClick={() => onResumeTransfer(transferJob.id)}
              className="px-4 py-2 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 transition-colors"
            >
              Resume Transfer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}