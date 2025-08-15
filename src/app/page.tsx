'use client';

import { useState, useEffect } from 'react';
import { MusicService, Playlist, TransferJob } from '@/types';
import ServiceCard from '@/components/ServiceCard';
import PlaylistCard from '@/components/PlaylistCard';
import TransferProgress from '@/components/TransferProgress';
import DeezerTokenInput from '@/components/DeezerTokenInput';
import QueueManager from '@/components/QueueManager';
import { useAuth } from '@/hooks/useAuth';

export default function Home() {
  const { authStatus, connectService, disconnectService, getPlaylists, isLoading } = useAuth();
  
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylists, setSelectedPlaylists] = useState<Playlist[]>([]);
  const [sourceService, setSourceService] = useState<MusicService | null>(null);
  const [targetService, setTargetService] = useState<MusicService | null>(null);
  const [transferJobs, setTransferJobs] = useState<TransferJob[]>([]);
  const [currentStep, setCurrentStep] = useState<'select-source' | 'connect-source' | 'select-destination' | 'connect-destination' | 'select-playlists' | 'transfer'>(() => {
    // Try to restore state from sessionStorage
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('workflow-step');
      return saved as any || 'select-source';
    }
    return 'select-source';
  });
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [showDeezerTokenInput, setShowDeezerTokenInput] = useState(false);
  const [pendingTransfers, setPendingTransfers] = useState<string[]>([]);

  // Persist workflow state
  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('workflow-step', currentStep);
      if (sourceService) sessionStorage.setItem('source-service', sourceService);
      if (targetService) sessionStorage.setItem('target-service', targetService);
    }
  }, [currentStep, sourceService, targetService]);

  // Restore workflow state on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedSource = sessionStorage.getItem('source-service') as MusicService | null;
      const savedTarget = sessionStorage.getItem('target-service') as MusicService | null;
      if (savedSource) setSourceService(savedSource);
      if (savedTarget) setTargetService(savedTarget);
    }
  }, []);

  // Start pending transfers when jobs are created
  useEffect(() => {
    if (pendingTransfers.length > 0) {
      pendingTransfers.forEach((jobId, index) => {
        setTimeout(() => {
          console.log(`Starting transfer ${index + 1}/${pendingTransfers.length} for job:`, jobId);
          startTransfer(jobId);
        }, index * 1000);
      });
      setPendingTransfers([]);
    }
  }, [transferJobs, pendingTransfers]);

  // Load playlists when a service gets connected
  useEffect(() => {
    const loadPlaylistsForConnectedServices = async () => {
      const connectedServices = Object.entries(authStatus)
        .filter(([_, connection]) => connection.isConnected)
        .map(([service, _]) => service as MusicService);

      const allPlaylists: Playlist[] = [];
      
      for (const service of connectedServices) {
        try {
          const servicePlaylists = await getPlaylists(service);
          allPlaylists.push(...servicePlaylists);
        } catch (error) {
          console.error(`Failed to load playlists for ${service}:`, error);
          // Show user-friendly error for token expiration
          if (error instanceof Error && error.message.includes('token expired')) {
            alert(`${service} token expired. Please reconnect to ${service}.`);
          }
        }
      }
      
      setPlaylists(allPlaylists);
    };

    loadPlaylistsForConnectedServices();
  }, [authStatus]);

  const handleConnect = async (service: MusicService) => {
    try {
      if (service === 'deezer') {
        // Show the manual token input for Deezer
        setShowDeezerTokenInput(true);
        return;
      }
      
      console.log(`Attempting to connect to ${service}...`);
      await connectService(service);
      
      // Auto-advance workflow
      if (service === sourceService && currentStep === 'connect-source') {
        console.log('Auto-advancing to select-destination');
        setCurrentStep('select-destination');
      } else if (service === targetService && currentStep === 'connect-destination') {
        console.log('Auto-advancing to select-playlists');
        setCurrentStep('select-playlists');
      }
    } catch (error) {
      console.error(`Failed to connect to ${service}:`, error);
      alert(`Failed to connect to ${service}. Please try again.`);
    }
  };

  const handleDeezerTokenSubmit = async (token: string) => {
    try {
      await connectService('deezer', token);
      setShowDeezerTokenInput(false);
      
      // Auto-advance workflow
      if ('deezer' === sourceService && currentStep === 'connect-source') {
        setCurrentStep('select-destination');
      } else if ('deezer' === targetService && currentStep === 'connect-destination') {
        setCurrentStep('select-playlists');
      }
    } catch (error) {
      console.error('Failed to connect to Deezer:', error);
      alert('Failed to connect to Deezer. Please check your token and try again.');
    }
  };

  const handleDisconnect = async (service: MusicService) => {
    try {
      await disconnectService(service);
      setPlaylists(prev => prev.filter(playlist => playlist.service !== service));
      
      // Reset workflow if disconnecting current source/target
      if (service === sourceService) {
        setSourceService(null);
        setCurrentStep('select-source');
      } else if (service === targetService) {
        setTargetService(null);
        if (sourceService) {
          setCurrentStep('select-destination');
        }
      }
    } catch (error) {
      console.error(`Failed to disconnect from ${service}:`, error);
    }
  };

  const handlePlaylistSelect = (playlist: Playlist) => {
    setSelectedPlaylists(prev => {
      const isSelected = prev.some(p => p.id === playlist.id && p.service === playlist.service);
      if (isSelected) {
        return prev.filter(p => !(p.id === playlist.id && p.service === playlist.service));
      } else {
        return [...prev, playlist];
      }
    });
  };

  const handleSelectSource = (service: MusicService) => {
    setSourceService(service);
    const connection = authStatus[service];
    if (connection?.isConnected) {
      setCurrentStep('select-destination');
    } else {
      setCurrentStep('connect-source');
    }
  };

  const handleSelectDestination = (service: MusicService) => {
    setTargetService(service);
    const connection = authStatus[service];
    if (connection?.isConnected) {
      setCurrentStep('select-playlists');
    } else {
      setCurrentStep('connect-destination');
    }
  };

  const handleTransferAll = async () => {
    if (selectedPlaylists.length === 0 || !sourceService || !targetService) return;

    const newTransferJobs = selectedPlaylists.map((playlist, index) => ({
      id: `transfer-${Date.now()}-${index}`,
      sourceService,
      targetService,
      sourcePlaylist: playlist,
      status: 'pending' as const,
      progress: 0,
      matchedTracks: 0,
      totalTracks: playlist.trackCount || playlist.tracks.length,
      errors: [],
      createdAt: new Date(),
    }));

    // Create a transfer queue
    try {
      const queueName = `${sourceService} to ${targetService} - ${new Date().toLocaleDateString()}`;
      const response = await fetch('/api/transfer-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: queueName,
          jobs: newTransferJobs,
        }),
      });

      if (response.ok) {
        const queue = await response.json();
        console.log('Created transfer queue:', queue);
        
        // Start the first job
        const firstJob = newTransferJobs[0];
        if (firstJob) {
          setTransferJobs(newTransferJobs);
          setCurrentStep('transfer');
          
          // Start first transfer with queue info
          setTimeout(() => {
            startTransferWithQueue(firstJob.id, queue.id);
          }, 1000);
        }
      }
    } catch (error) {
      console.error('Failed to create transfer queue:', error);
      // Fallback to old behavior
      setTransferJobs(newTransferJobs);
      setCurrentStep('transfer');
      setPendingTransfers(newTransferJobs.map(job => job.id));
    }
  };

  const startTransferWithQueue = async (jobId: string, queueId: string) => {
    return startTransfer(jobId, queueId);
  };

  const startTransfer = async (jobId: string, queueId?: string) => {
    console.log('Starting transfer for job:', jobId);
    console.log('Available jobs:', transferJobs.map(j => j.id));
    
    const job = transferJobs.find(j => j.id === jobId);
    if (!job) {
      console.error('Job not found:', jobId);
      return;
    }
    if (!sourceService || !targetService) {
      console.error('Source or target service not set:', { sourceService, targetService });
      return;
    }

    setTransferJobs(prev => 
      prev.map(j => 
        j.id === jobId ? { 
          ...j, 
          status: 'in_progress' as const,
          currentTrack: 0,
          timeElapsed: 0,
          estimatedTimeRemaining: 0,
          currentTrackName: '',
          statusMessage: 'Starting transfer...'
        } : j
      )
    );

    try {
      console.log(`Starting streaming transfer for playlist: ${job.sourcePlaylist?.name}`);
      
      const response = await fetch('/api/transfer-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceService,
          targetService,
          playlistId: job.sourcePlaylist?.id,
          queueId,
          jobId,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response body reader available');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              setTransferJobs(prev => 
                prev.map(j => {
                  if (j.id === jobId) {
                    return {
                      ...j,
                      status: data.status === 'completed' ? 'completed' as const : 
                             data.status === 'error' ? 'failed' as const : 
                             data.status === 'quota_exceeded' ? 'quota_exceeded' as const : 'in_progress' as const,
                      progress: data.progress || 0,
                      matchedTracks: data.results?.addedTracks || data.currentTrack || 0,
                      totalTracks: data.totalTracks || j.totalTracks,
                      currentTrack: data.currentTrack || 0,
                      timeElapsed: data.timeElapsed || 0,
                      estimatedTimeRemaining: data.estimatedTimeRemaining || 0,
                      currentTrackName: data.trackName ? `${data.trackName} by ${data.trackArtist}` : '',
                      statusMessage: data.message || '',
                      errors: data.results?.errors || (data.error ? [data.error] : j.errors || []),
                    };
                  }
                  return j;
                })
              );

              if (data.status === 'completed') {
                console.log('Transfer completed:', data.results);
                break;
              }
              
              if (data.status === 'error') {
                console.error('Transfer failed:', data.error);
                break;
              }
            } catch (parseError) {
              console.error('Error parsing SSE data:', parseError);
            }
          }
        }
      }

    } catch (error) {
      console.error('Transfer error:', error);
      setTransferJobs(prev => 
        prev.map(j => {
          if (j.id === jobId) {
            return {
              ...j,
              status: 'failed' as const,
              progress: 0,
              errors: ['Network error: Please check your connection and try again'],
              statusMessage: 'Transfer failed',
            };
          }
          return j;
        })
      );
    }
  };

  const isSourceConnected = sourceService ? authStatus[sourceService]?.isConnected : false;
  const isTargetConnected = targetService ? authStatus[targetService]?.isConnected : false;
  const sourcePlaylists = playlists.filter(p => p.service === sourceService);
  const availableDestinations = Object.keys(authStatus).filter(s => s !== sourceService) as MusicService[];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-main flex items-center justify-center">
        <div className="text-center">
          <div className="animate-float mb-6">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-warm-lg">
              <span className="text-3xl">🎵</span>
            </div>
          </div>
          <div className="text-2xl font-bold text-white mb-2 animate-pulse-warm">Loading...</div>
          <div className="text-white/80">Setting up Music Everywhere</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Modern Hero Section */}
      <div className="relative overflow-hidden">
        {/* Background gradients */}
        <div className="absolute inset-0 bg-gradient-hero"></div>
        <div className="absolute inset-0 bg-gradient-blur backdrop-blur-xs"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-glass backdrop-blur-sm border border-white/20 rounded-2xl shadow-glass mb-8 animate-float">
              <span className="text-3xl">🎵</span>
            </div>
            <h1 className="text-6xl md:text-7xl font-bold bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 bg-clip-text text-transparent mb-6">
              Music Everywhere
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed mb-8">
              Transfer your playlists seamlessly between 
              <span className="font-semibold text-gray-900"> Spotify</span>, 
              <span className="font-semibold text-gray-900"> Deezer</span>, and 
              <span className="font-semibold text-gray-900"> YouTube Music</span>.
              <br />
              <span className="text-lg text-gray-500">Built for music lovers who don't want to be locked into one platform.</span>
            </p>
            
            {/* Feature highlights */}
            <div className="flex flex-wrap justify-center gap-4 mb-12">
              <div className="flex items-center gap-2 px-4 py-2 bg-white/50 backdrop-blur-sm rounded-full border border-white/20">
                <span className="text-green-600">✓</span>
                <span className="text-sm font-medium text-gray-700">Queue & Resume</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-white/50 backdrop-blur-sm rounded-full border border-white/20">
                <span className="text-green-600">✓</span>
                <span className="text-sm font-medium text-gray-700">Smart Matching</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-white/50 backdrop-blur-sm rounded-full border border-white/20">
                <span className="text-green-600">✓</span>
                <span className="text-sm font-medium text-gray-700">Bulk Transfer</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Modern Progress Steps */}
        <div className="mb-16">
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-modern-lg border border-white/20 p-8">
            <h3 className="text-2xl font-bold text-gray-900 text-center mb-8">Transfer Process</h3>
            <div className="flex items-center justify-center space-x-2 md:space-x-6">
              {[
                { step: 'select-source', label: 'Select Source', icon: '🎯' },
                { step: 'connect-source', label: 'Connect Source', icon: '🔗' },
                { step: 'select-destination', label: 'Select Destination', icon: '📍' },
                { step: 'connect-destination', label: 'Connect Destination', icon: '🔐' },
                { step: 'select-playlists', label: 'Select Playlists', icon: '📋' },
                { step: 'transfer', label: 'Transfer', icon: '⚡' },
              ].map((item, index) => {
                const stepOrder = ['select-source', 'connect-source', 'select-destination', 'connect-destination', 'select-playlists', 'transfer'];
                const currentIndex = stepOrder.indexOf(currentStep);
                const itemIndex = stepOrder.indexOf(item.step);
                const isActive = currentStep === item.step;
                const isCompleted = currentIndex > itemIndex;
                
                return (
                  <div key={item.step} className="flex items-center">
                    <div className="text-center">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold transition-all duration-500 ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/25 scale-110'
                          : isCompleted
                          ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-lg shadow-green-500/25'
                          : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                      }`}>
                        {isCompleted ? '✓' : item.icon}
                      </div>
                      <div className={`mt-3 text-sm font-medium transition-colors duration-300 ${
                        isActive 
                          ? 'text-blue-600' 
                          : isCompleted
                          ? 'text-green-600'
                          : 'text-gray-500'
                      }`}>
                        {item.label}
                      </div>
                    </div>
                    {index < 5 && (
                      <div className={`mx-3 w-12 h-1 rounded-full transition-all duration-500 ${
                        isCompleted
                          ? 'bg-gradient-to-r from-green-400 to-emerald-500'
                          : isActive && index < currentIndex
                          ? 'bg-gradient-to-r from-blue-400 to-purple-500'
                          : 'bg-gray-200'
                      }`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Step 1: Select Source Service */}
        {currentStep === 'select-source' && (
          <div className="space-y-12">
            <div className="text-center">
              <h2 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-4">
                Select Your Source Music Service
              </h2>
              <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                Choose where your playlists currently exist. We'll help you connect and transfer them.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {(Object.keys(authStatus) as MusicService[]).map((service) => (
                <button
                  key={service}
                  onClick={() => handleSelectSource(service)}
                  className={`group relative p-8 rounded-3xl border transition-all duration-500 hover:scale-105 ${
                    sourceService === service
                      ? 'border-blue-200 bg-gradient-to-br from-blue-50 via-white to-purple-50 shadow-lg shadow-blue-500/10'
                      : 'border-gray-200 bg-white/70 backdrop-blur-sm hover:border-gray-300 hover:shadow-modern-lg'
                  }`}
                >
                  <div className="text-center">
                    <div className={`inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6 transition-all duration-500 ${
                      sourceService === service
                        ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/25'
                        : 'bg-gray-100 group-hover:bg-gradient-to-r group-hover:from-gray-200 group-hover:to-gray-100'
                    }`}>
                      <span className="text-3xl">
                        {service === 'spotify' ? '🎵' : service === 'deezer' ? '🎶' : '📺'}
                      </span>
                    </div>
                    <div className="text-2xl font-bold capitalize mb-4 text-gray-900">{service}</div>
                    <div className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-semibold transition-all duration-300 ${
                      authStatus[service].isConnected 
                        ? 'bg-green-100 text-green-800 border border-green-200' 
                        : 'bg-orange-100 text-orange-800 border border-orange-200'
                    }`}>
                      {authStatus[service].isConnected ? '✅ Connected' : '⚠️ Not Connected'}
                    </div>
                  </div>
                  {sourceService === service && (
                    <div className="absolute -top-3 -right-3 w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center shadow-lg">
                      <span className="text-white text-lg">✓</span>
                    </div>
                  )}
                  
                  {/* Hover effect overlay */}
                  <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Connect Source Service */}
        {currentStep === 'connect-source' && sourceService && (
          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-gray-900 text-center">Step 2: Connect to {sourceService}</h2>
            <p className="text-gray-600 text-center">Connect your {sourceService} account to access your playlists</p>
            <div className="max-w-md mx-auto">
              <ServiceCard
                service={sourceService}
                isConnected={isSourceConnected || false}
                onConnect={() => handleConnect(sourceService)}
                onDisconnect={() => handleDisconnect(sourceService)}
                userInfo={authStatus[sourceService]?.userInfo}
              />
            </div>
            <div className="text-center">
              <button
                onClick={() => setCurrentStep('select-source')}
                className="text-blue-600 hover:text-blue-800"
              >
                ← Back to Source Selection
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Select Destination Service */}
        {currentStep === 'select-destination' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-gray-900 text-center">Step 3: Select Destination Service</h2>
            <p className="text-gray-600 text-center">Choose where you want to transfer your playlists</p>
            <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              {availableDestinations.map((service) => (
                <button
                  key={service}
                  onClick={() => handleSelectDestination(service)}
                  className={`p-6 rounded-lg border-2 transition-all hover:shadow-lg ${
                    targetService === service
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="text-center">
                    <div className="text-3xl mb-2">
                      {service === 'spotify' ? '🎵' : service === 'deezer' ? '🎶' : '📺'}
                    </div>
                    <div className="text-xl font-semibold capitalize mb-2">{service}</div>
                    <div className="text-sm text-gray-600">
                      {authStatus[service].isConnected ? 'Connected ✅' : 'Not Connected'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="text-center">
              <button
                onClick={() => setCurrentStep('select-source')}
                className="text-blue-600 hover:text-blue-800"
              >
                ← Back to Source Selection
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Connect Destination Service */}
        {currentStep === 'connect-destination' && targetService && (
          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-gray-900 text-center">Step 4: Connect to {targetService}</h2>
            <p className="text-gray-600 text-center">Connect your {targetService} account to enable playlist transfers</p>
            <div className="max-w-md mx-auto">
              <ServiceCard
                service={targetService}
                isConnected={isTargetConnected || false}
                onConnect={() => handleConnect(targetService)}
                onDisconnect={() => handleDisconnect(targetService)}
                userInfo={authStatus[targetService]?.userInfo}
              />
            </div>
            <div className="text-center">
              <button
                onClick={() => setCurrentStep('select-destination')}
                className="text-blue-600 hover:text-blue-800"
              >
                ← Back to Destination Selection
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Select Playlists */}
        {currentStep === 'select-playlists' && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-semibold text-gray-900">Step 5: Select Playlists to Transfer</h2>
              <p className="text-gray-600">Choose which playlists to transfer from {sourceService} to {targetService}</p>
              <div className="mt-4 text-sm text-gray-500">
                {selectedPlaylists.length} playlist{selectedPlaylists.length !== 1 ? 's' : ''} selected
              </div>
            </div>
            
            {sourcePlaylists.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sourcePlaylists.map((playlist) => (
                  <PlaylistCard
                    key={`${playlist.service}-${playlist.id}`}
                    playlist={playlist}
                    isSelected={selectedPlaylists.some(p => p.id === playlist.id && p.service === playlist.service)}
                    onSelect={handlePlaylistSelect}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="text-gray-400 text-4xl mb-4">🎵</div>
                <div className="text-lg text-gray-600 mb-2">No playlists found</div>
                <div className="text-sm text-gray-500">
                  Make sure you're connected to {sourceService} and have playlists in your account
                </div>
              </div>
            )}

            <div className="flex justify-between items-center">
              <button
                onClick={() => setCurrentStep('select-destination')}
                className="text-blue-600 hover:text-blue-800"
              >
                ← Back to Destination Selection
              </button>
              
              {selectedPlaylists.length > 0 && (
                <button
                  onClick={handleTransferAll}
                  className="bg-green-600 text-white px-8 py-3 rounded-lg text-lg font-medium hover:bg-green-700 transition-colors"
                >
                  Transfer {selectedPlaylists.length} Playlist{selectedPlaylists.length !== 1 ? 's' : ''}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Queue Manager - Always Visible */}
        <QueueManager onStartTransfer={(job, queueId) => startTransferWithQueue(job.id, queueId)} />

        {/* Step 6: Transfer Progress */}
        {currentStep === 'transfer' && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-semibold text-gray-900">Step 6: Transfer in Progress</h2>
              <p className="text-gray-600">Transferring {transferJobs.length} playlist{transferJobs.length !== 1 ? 's' : ''} from {sourceService} to {targetService}</p>
            </div>

            <div className="space-y-4">
              {transferJobs.map((job) => (
                <TransferProgress 
                  key={job.id} 
                  transferJob={job} 
                  onResumeTransfer={(jobId) => startTransfer(jobId)}
                />
              ))}
            </div>

            {transferJobs.length > 0 && transferJobs.every(job => job.status === 'completed') && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
                <div className="text-green-600 text-xl mb-2">🎉</div>
                <h3 className="text-lg font-semibold text-green-800 mb-2">All Transfers Completed!</h3>
                <p className="text-green-700 mb-4">
                  Successfully transferred {transferJobs.length} playlist{transferJobs.length !== 1 ? 's' : ''} to {targetService}.
                </p>
                <div className="space-y-2">
                  <div className="text-sm text-green-600">
                    Total tracks: {transferJobs.reduce((sum, job) => sum + job.totalTracks, 0)}
                  </div>
                  <div className="text-sm text-green-600">
                    Successfully matched: {transferJobs.reduce((sum, job) => sum + job.matchedTracks, 0)}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setCurrentStep('select-source');
                    setTransferJobs([]);
                    setSelectedPlaylists([]);
                    setSourceService(null);
                    setTargetService(null);
                  }}
                  className="mt-4 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Start New Transfer
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Deezer Token Input Modal */}
      {showDeezerTokenInput && (
        <DeezerTokenInput
          onTokenSubmit={handleDeezerTokenSubmit}
          onCancel={() => setShowDeezerTokenInput(false)}
        />
      )}
    </div>
  );
}