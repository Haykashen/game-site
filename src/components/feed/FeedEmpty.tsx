import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '../ui/Feedback';

interface FeedEmptyProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

/** Compact empty state shared by the discussions and news feeds. */
export function FeedEmpty({ icon: Icon, title, description, action }: FeedEmptyProps) {
  return <EmptyState icon={<Icon size={24} aria-hidden="true" />} title={title} description={description} action={action} />;
}
