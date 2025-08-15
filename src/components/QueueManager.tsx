'use client';

import { useState, useEffect } from 'react';
import { TransferQueue, TransferJob } from '@/types';

interface QueueManagerProps {
  onStartTransfer: (job: TransferJob, queueId: string) => void;
}

export default function QueueManager({ onStartTransfer }: QueueManagerProps) {
  const [queues, setQueues] = useState<TransferQueue[]>([]);
  const [selectedQueue, setSelectedQueue] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadQueues();
  }, []);

  const loadQueues = async () => {
    try {
      const response = await fetch('/api/transfer-queue');
      if (response.ok) {
        const data = await response.json();
        setQueues(data.queues || []);
      }
    } catch (error) {
      console.error('Failed to load queues:', error);
    }
  };

  const createQueue = async (name: string, jobs: TransferJob[]) => {
    try {
      setLoading(true);
      const response = await fetch('/api/transfer-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name,
          jobs,
        }),
      });

      if (response.ok) {
        const newQueue = await response.json();
        setQueues(prev => [...prev, newQueue]);
        return newQueue;
      }
    } catch (error) {
      console.error('Failed to create queue:', error);
    } finally {
      setLoading(false);
    }
  };

  const pauseQueue = async (queueId: string) => {
    try {
      const response = await fetch('/api/transfer-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pause',
          queueId,
        }),
      });

      if (response.ok) {
        await loadQueues();
      }
    } catch (error) {
      console.error('Failed to pause queue:', error);
    }
  };

  const resumeQueue = async (queueId: string) => {
    try {
      const response = await fetch('/api/transfer-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resume',
          queueId,
        }),
      });

      if (response.ok) {
        await loadQueues();
        // Start processing the next job
        const queue = queues.find(q => q.id === queueId);
        if (queue) {
          const nextJob = getNextPendingJob(queue);
          if (nextJob) {
            onStartTransfer(nextJob, queueId);
          }
        }
      }
    } catch (error) {
      console.error('Failed to resume queue:', error);
    }
  };

  const deleteQueue = async (queueId: string) => {
    try {
      const response = await fetch('/api/transfer-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          queueId,
        }),
      });

      if (response.ok) {
        setQueues(prev => prev.filter(q => q.id !== queueId));
      }
    } catch (error) {
      console.error('Failed to delete queue:', error);
    }
  };

  const getNextPendingJob = (queue: TransferQueue): TransferJob | null => {
    return queue.jobs.find(job => 
      ['pending', 'paused', 'quota_exceeded'].includes(job.status)
    ) || null;
  };

  const getQueueProgress = (queue: TransferQueue) => {
    const completed = queue.jobs.filter(job => job.status === 'completed').length;
    const total = queue.jobs.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percentage };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'text-blue-600 bg-blue-100';
      case 'paused': return 'text-yellow-600 bg-yellow-100';
      case 'completed': return 'text-green-600 bg-green-100';
      case 'quota_exceeded': return 'text-orange-600 bg-orange-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-modern-lg border border-white/20 p-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-blue-600 rounded-2xl flex items-center justify-center">
              <span className="text-2xl">📋</span>
            </div>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                Transfer Queues
              </h2>
              <p className="text-gray-600">Manage your playlist transfer jobs</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-gray-900">{queues.length}</div>
            <div className="text-sm text-gray-500">
              queue{queues.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>

        {queues.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 bg-gradient-to-r from-gray-200 to-gray-300 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <span className="text-4xl">📋</span>
            </div>
            <div className="text-xl font-semibold text-gray-900 mb-2">No transfer queues</div>
            <div className="text-gray-600 max-w-md mx-auto">
              Create playlist transfers to build a queue. Queues help you manage transfers and resume them when API limits reset.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {queues.map((queue) => {
              const progress = getQueueProgress(queue);
              const nextJob = getNextPendingJob(queue);
              
              return (
                <div
                  key={queue.id}
                  className={`border rounded-2xl p-6 transition-all duration-500 hover:shadow-modern-lg cursor-pointer ${
                    selectedQueue === queue.id 
                      ? 'border-blue-200 bg-gradient-to-br from-blue-50 via-white to-purple-50 shadow-lg shadow-blue-500/10' 
                      : 'border-gray-200 bg-white/70 backdrop-blur-sm hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedQueue(selectedQueue === queue.id ? null : queue.id)}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <h3 className="font-semibold text-gray-900">{queue.name}</h3>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(queue.status)}`}>
                        {queue.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      {queue.status === 'paused' || queue.status === 'idle' ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            resumeQueue(queue.id);
                          }}
                          className="px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl text-sm font-medium hover:from-green-600 hover:to-emerald-700 transition-all duration-300 shadow-lg shadow-green-500/25"
                          disabled={!nextJob}
                        >
                          ▶️ Resume
                        </button>
                      ) : queue.status === 'running' ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            pauseQueue(queue.id);
                          }}
                          className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-600 text-white rounded-xl text-sm font-medium hover:from-yellow-600 hover:to-orange-700 transition-all duration-300 shadow-lg shadow-yellow-500/25"
                        >
                          ⏸️ Pause
                        </button>
                      ) : null}
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Are you sure you want to delete this queue?')) {
                            deleteQueue(queue.id);
                          }
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-red-500 to-pink-600 text-white rounded-xl text-sm font-medium hover:from-red-600 hover:to-pink-700 transition-all duration-300 shadow-lg shadow-red-500/25"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>

                  {/* Modern Progress Bar */}
                  <div className="mb-4">
                    <div className="flex justify-between text-sm font-medium text-gray-700 mb-2">
                      <span>Progress</span>
                      <span className="text-gray-900">{progress.completed}/{progress.total} completed ({progress.percentage}%)</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-purple-600 h-3 rounded-full transition-all duration-700 ease-out shadow-sm"
                        style={{ width: `${progress.percentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Queue Details */}
                  {selectedQueue === queue.id && (
                    <div className="mt-4 space-y-3 border-t pt-4">
                      <h4 className="font-medium text-gray-900">Jobs in Queue:</h4>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {queue.jobs.map((job, index) => (
                          <div key={job.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center space-x-3">
                              <span className="text-sm font-medium text-gray-500">#{index + 1}</span>
                              <div>
                                <div className="font-medium text-gray-900">{job.sourcePlaylist.name}</div>
                                <div className="text-sm text-gray-600">
                                  {job.sourceService} → {job.targetService}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(job.status)}`}>
                                {job.status.replace('_', ' ').toUpperCase()}
                              </span>
                              {job.progress > 0 && (
                                <span className="text-xs text-gray-500">{job.progress}%</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      
                      {nextJob && (
                        <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                          <div className="text-sm font-medium text-blue-800 mb-1">Next Job:</div>
                          <div className="text-sm text-blue-700">
                            {nextJob.sourcePlaylist.name} ({nextJob.sourceService} → {nextJob.targetService})
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}