import type { ReactNode } from 'react';
import type { ReviewState } from '../../types/eval';

export type TagTone = 'green' | 'red' | 'amber' | 'gray' | 'blue';

export function Tag({
  tone = 'gray',
  children,
}: {
  tone?: TagTone;
  children: ReactNode;
}) {
  return <span className={`tag tag--${tone}`}>{children}</span>;
}

export function ReviewTag({ state }: { state: ReviewState }) {
  if (state === 'Pass') return <Tag tone="green">通过</Tag>;
  if (state === 'Fail') return <Tag tone="red">不通过</Tag>;
  return <Tag tone="amber">待复核</Tag>;
}

export function SeverityTag({ severity }: { severity: 'P0' | 'P1' | 'P2' }) {
  if (severity === 'P0') return <Tag tone="red">P0 紧急</Tag>;
  if (severity === 'P1') return <Tag tone="amber">P1 高优</Tag>;
  return <Tag tone="gray">P2</Tag>;
}