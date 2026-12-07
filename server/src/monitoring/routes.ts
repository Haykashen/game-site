import type { FastifyInstance } from 'fastify';
import { requireRoles } from '../auth/authorization.js';
import { badRequest } from '../errors.js';
import type { ServerMonitor } from './service.js';

export function registerServerMonitoringRoutes(app: FastifyInstance, monitor: ServerMonitor) {
  app.get('/api/v1/admin/server/alerts-count', {preHandler: app.authenticate}, async (request, reply) => {
    requireRoles(request, ['admin']);
    reply.header('Cache-Control', 'no-store');
    return {count: monitor.snapshot(1).alerts.filter(alert => !alert.resolvedAt).length};
  });
  app.get('/api/v1/admin/server', {preHandler: app.authenticate}, async (request, reply) => {
    requireRoles(request, ['admin']);
    const period = (request.query as {period?: string}).period ?? '24h';
    if (!['1h', '24h', '7d'].includes(period)) throw badRequest('Выберите час, сутки или неделю.');
    reply.header('Cache-Control', 'no-store');
    return monitor.snapshot(period === '1h' ? 1 : period === '7d' ? 168 : 24);
  });
}
