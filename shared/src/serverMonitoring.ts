export interface ServerSample {
  at: string;
  intervalSeconds: number;
  cpuPercent: number | null;
  memoryPercent: number | null;
  memoryUsedBytes: number | null;
  memoryTotalBytes: number | null;
  processMemoryBytes: number;
  diskFreeBytes: number | null;
  diskTotalBytes: number | null;
  databaseUp: boolean;
  databaseMs: number | null;
  requests: number;
  errors5xx: number;
  limited429: number;
  p95Ms: number | null;
}
export interface ServerAlert {
  code: string;
  level: 'warning' | 'critical';
  message: string;
  since: string;
  resolvedAt: string | null;
}
export interface ServerBackup {
  completedAt: string;
  databaseBytes: number;
  uploadsBytes: number;
  requiredFreeBytes: number;
}
export interface ServerMonitoringDto {
  enabled: boolean;
  generatedAt: string;
  startedAt: string;
  revision: string | null;
  intervalSeconds: number;
  retentionDays: number;
  latest: ServerSample | null;
  history: ServerSample[];
  alerts: ServerAlert[];
  backup: ServerBackup | null;
  storageHealthy: boolean;
  externalAlertsConfigured: boolean;
}
