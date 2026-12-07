import type { FastifyRequest } from 'fastify';
import type { RateLimitPluginOptions } from '@fastify/rate-limit';

/** Independent budgets: a gallery must never consume the API navigation budget. */
function bucket(request: FastifyRequest): 'media' | 'read' | 'write' | 'page' {
  const path = request.url.split('?', 1)[0]!;
  if (path.startsWith('/uploads/')) return 'media';
  if (!path.startsWith('/api/')) return 'page';
  return ['GET', 'HEAD', 'OPTIONS'].includes(request.method) ? 'read' : 'write';
}

export const navigationRateLimits: RateLimitPluginOptions = {
  timeWindow: '1 minute',
  max: request => ({media: 3000, read: 600, write: 60, page: 120})[bucket(request)],
  keyGenerator: request => `${request.ip}:${bucket(request)}`,
};
