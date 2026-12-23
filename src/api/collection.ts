import type {
  CollectionCatalogDto,
  CopyDetailsInput,
  CopyDto,
  CollectionStatsDto,
} from '@discvault/shared';
import { apiRequest } from './client';

export function listCopies(signal?: AbortSignal): Promise<CopyDto[]> {
  return apiRequest<CopyDto[]>('/api/v1/collection/copies', { ...(signal ? { signal } : {}) });
}

export function createCopyRequest(editionId: string, details?: CopyDetailsInput): Promise<CopyDto> {
  return apiRequest<CopyDto>('/api/v1/collection/copies', {
    method: 'POST',
    body: { ...details, editionId },
  });
}

export function updateCopyEditionRequest(
  editionId: string,
  details: CopyDetailsInput & {quantity?: number},
): Promise<CopyDto[]> {
  return apiRequest<CopyDto[]>(
    `/api/v1/collection/editions/${encodeURIComponent(editionId)}`,
    { method: 'PATCH', body: details },
  );
}

export function setEditionQuantityRequest(
  editionId: string,
  quantity: number,
): Promise<CopyDto[]> {
  return apiRequest<CopyDto[]>(
    `/api/v1/collection/editions/${encodeURIComponent(editionId)}/quantity`,
    { method: 'PUT', body: { quantity } },
  );
}

export function deleteEditionRequest(editionId: string): Promise<void> {
  return apiRequest<void>(
    `/api/v1/collection/editions/${encodeURIComponent(editionId)}`,
    { method: 'DELETE' },
  );
}

export function fetchCollectionStats(signal?: AbortSignal): Promise<CollectionStatsDto> {
  return apiRequest<CollectionStatsDto>('/api/v1/collection/stats', signal ? {signal} : {});
}

export function fetchCollectionCatalog(signal: AbortSignal): Promise<CollectionCatalogDto> {
  return apiRequest('/api/v1/collection/catalog', {signal});
}
