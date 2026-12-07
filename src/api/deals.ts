import type {
  DealDto,
  DealStatus,
  Paginated,
  ReviewCreateInput,
  ReviewDto,
} from '@discvault/shared';
import { apiRequest } from './client';

export interface DealListParams {
  role?: 'all' | 'buyer' | 'seller';
  status?: 'all' | DealStatus;
  page?: number;
  pageSize?: number;
  entryId?: string;
  statusId?: string;
  q?: string;
}

export function listDeals(
  params: DealListParams = {},
  signal?: AbortSignal,
): Promise<Paginated<DealDto>> {
  const query = new URLSearchParams();

  if (params.role) query.set('role', params.role);
  if (params.status) query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  if (params.pageSize) query.set('pageSize', String(params.pageSize));
  if (params.entryId) query.set('entryId', params.entryId);
  if (params.statusId) query.set('statusId', params.statusId);
  if (params.q) query.set('q', params.q);

  const suffix = query.toString();
  return apiRequest<Paginated<DealDto>>(
    `/api/v1/deals${suffix ? `?${suffix}` : ''}`, {...(signal ? {signal} : {})},
  );
}

export function updateDealStatus(
  id: string,
  status: 'completed' | 'cancelled',
  reason?: string,
): Promise<DealDto> {
  return apiRequest<DealDto>(`/api/v1/deals/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status, ...(reason ? {reason} : {}) },
  });
}

export function createReview(
  dealId: string,
  input: ReviewCreateInput,
): Promise<ReviewDto> {
  return apiRequest<ReviewDto>(
    `/api/v1/deals/${encodeURIComponent(dealId)}/reviews`,
    { method: 'POST', body: input },
  );
}
