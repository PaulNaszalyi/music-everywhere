import { TransferQueue, TransferJob } from '@/types';

const QUEUE_STORAGE_KEY = 'music-everywhere-transfer-queue';

export class TransferQueueManager {
  private static instance: TransferQueueManager;
  private queues: Map<string, TransferQueue> = new Map();

  private constructor() {
    if (typeof window !== 'undefined') {
      this.loadFromStorage();
    }
  }

  static getInstance(): TransferQueueManager {
    if (!TransferQueueManager.instance) {
      TransferQueueManager.instance = new TransferQueueManager();
    }
    return TransferQueueManager.instance;
  }

  private saveToStorage() {
    if (typeof window !== 'undefined') {
      const queuesArray = Array.from(this.queues.values());
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queuesArray));
    }
  }

  private loadFromStorage() {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (stored) {
        try {
          const queuesArray: TransferQueue[] = JSON.parse(stored);
          queuesArray.forEach(queue => {
            // Convert date strings back to Date objects
            queue.createdAt = new Date(queue.createdAt);
            if (queue.lastResumedAt) {
              queue.lastResumedAt = new Date(queue.lastResumedAt);
            }
            queue.jobs.forEach(job => {
              job.createdAt = new Date(job.createdAt);
            });
            this.queues.set(queue.id, queue);
          });
        } catch (error) {
          console.error('Failed to load transfer queues from storage:', error);
        }
      }
    }
  }

  createQueue(name: string, jobs: TransferJob[]): TransferQueue {
    const queue: TransferQueue = {
      id: `queue-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name,
      jobs,
      status: 'idle',
      currentJobIndex: 0,
      createdAt: new Date(),
    };

    this.queues.set(queue.id, queue);
    this.saveToStorage();
    return queue;
  }

  getQueue(id: string): TransferQueue | undefined {
    return this.queues.get(id);
  }

  getAllQueues(): TransferQueue[] {
    return Array.from(this.queues.values());
  }

  updateQueue(queue: TransferQueue) {
    this.queues.set(queue.id, { ...queue });
    this.saveToStorage();
  }

  deleteQueue(id: string) {
    this.queues.delete(id);
    this.saveToStorage();
  }

  updateJobInQueue(queueId: string, jobId: string, updates: Partial<TransferJob>) {
    const queue = this.queues.get(queueId);
    if (queue) {
      const jobIndex = queue.jobs.findIndex(job => job.id === jobId);
      if (jobIndex !== -1) {
        queue.jobs[jobIndex] = { ...queue.jobs[jobIndex], ...updates };
        this.saveToStorage();
      }
    }
  }

  pauseQueue(id: string) {
    const queue = this.queues.get(id);
    if (queue) {
      queue.status = 'paused';
      // Mark current job as paused if it's in progress
      const currentJob = queue.jobs[queue.currentJobIndex];
      if (currentJob && currentJob.status === 'in_progress') {
        currentJob.status = 'paused';
      }
      this.saveToStorage();
    }
  }

  resumeQueue(id: string) {
    const queue = this.queues.get(id);
    if (queue) {
      queue.status = 'running';
      queue.lastResumedAt = new Date();
      this.saveToStorage();
    }
  }

  getNextPendingJob(queueId: string): TransferJob | null {
    const queue = this.queues.get(queueId);
    if (!queue) return null;

    // Find first job that's pending, paused, or quota_exceeded
    for (let i = queue.currentJobIndex; i < queue.jobs.length; i++) {
      const job = queue.jobs[i];
      if (['pending', 'paused', 'quota_exceeded'].includes(job.status)) {
        queue.currentJobIndex = i;
        this.saveToStorage();
        return job;
      }
    }

    return null;
  }

  markJobCompleted(queueId: string, jobId: string) {
    const queue = this.queues.get(queueId);
    if (queue) {
      const job = queue.jobs.find(j => j.id === jobId);
      if (job) {
        job.status = 'completed';
        
        // Check if all jobs are completed
        const allCompleted = queue.jobs.every(j => 
          j.status === 'completed' || j.status === 'failed'
        );
        
        if (allCompleted) {
          queue.status = 'completed';
        }
        
        this.saveToStorage();
      }
    }
  }

  getQueueProgress(queueId: string): { completed: number; total: number; percentage: number } {
    const queue = this.queues.get(queueId);
    if (!queue) return { completed: 0, total: 0, percentage: 0 };

    const completed = queue.jobs.filter(job => job.status === 'completed').length;
    const total = queue.jobs.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { completed, total, percentage };
  }
}

export const transferQueueManager = TransferQueueManager.getInstance();