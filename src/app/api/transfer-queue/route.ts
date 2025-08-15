import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/route';

// In-memory queue storage (in production, use Redis or database)
const queues = new Map();

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queueId = url.searchParams.get('id');

    if (queueId) {
      const queue = queues.get(queueId);
      if (!queue) {
        return NextResponse.json({ error: 'Queue not found' }, { status: 404 });
      }
      return NextResponse.json(queue);
    } else {
      // Return all queues
      const allQueues = Array.from(queues.values());
      return NextResponse.json({ queues: allQueues });
    }
  } catch (error) {
    console.error('Queue GET error:', error);
    return NextResponse.json({ 
      error: 'Failed to get queue', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { action, queueId, ...data } = await request.json();

    switch (action) {
      case 'create': {
        const { name, jobs } = data;
        const queue = {
          id: `queue-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name,
          jobs,
          status: 'idle',
          currentJobIndex: 0,
          createdAt: new Date(),
          userId: session.user?.email, // Associate with user
        };
        
        queues.set(queue.id, queue);
        return NextResponse.json(queue);
      }

      case 'pause': {
        const queue = queues.get(queueId);
        if (!queue) {
          return NextResponse.json({ error: 'Queue not found' }, { status: 404 });
        }
        
        queue.status = 'paused';
        // Mark current job as paused if it's in progress
        const currentJob = queue.jobs[queue.currentJobIndex];
        if (currentJob && currentJob.status === 'in_progress') {
          currentJob.status = 'paused';
        }
        
        queues.set(queueId, queue);
        return NextResponse.json(queue);
      }

      case 'resume': {
        const queue = queues.get(queueId);
        if (!queue) {
          return NextResponse.json({ error: 'Queue not found' }, { status: 404 });
        }
        
        queue.status = 'running';
        queue.lastResumedAt = new Date();
        queues.set(queueId, queue);
        return NextResponse.json(queue);
      }

      case 'update_job': {
        const { jobId, updates } = data;
        const queue = queues.get(queueId);
        if (!queue) {
          return NextResponse.json({ error: 'Queue not found' }, { status: 404 });
        }
        
        const jobIndex = queue.jobs.findIndex((job: any) => job.id === jobId);
        if (jobIndex === -1) {
          return NextResponse.json({ error: 'Job not found' }, { status: 404 });
        }
        
        queue.jobs[jobIndex] = { ...queue.jobs[jobIndex], ...updates };
        queues.set(queueId, queue);
        return NextResponse.json(queue.jobs[jobIndex]);
      }

      case 'delete': {
        const deleted = queues.delete(queueId);
        if (!deleted) {
          return NextResponse.json({ error: 'Queue not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true });
      }

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Queue POST error:', error);
    return NextResponse.json({ 
      error: 'Queue operation failed', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  }
}

// Helper function to get next pending job in queue
export async function getNextPendingJob(queueId: string) {
  const queue = queues.get(queueId);
  if (!queue) return null;

  // Find first job that's pending, paused, or quota_exceeded
  for (let i = queue.currentJobIndex; i < queue.jobs.length; i++) {
    const job = queue.jobs[i];
    if (['pending', 'paused', 'quota_exceeded'].includes(job.status)) {
      queue.currentJobIndex = i;
      queues.set(queueId, queue);
      return job;
    }
  }

  return null;
}