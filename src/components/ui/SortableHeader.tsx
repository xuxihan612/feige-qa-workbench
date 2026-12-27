import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { SortDirection } from '../../utils/sort';

export interface SortableHeaderProps {
  label: string;
  active: boolean;
  direction: SortDirection;
  onClick: () => void;
}

export function SortableHeader({
  label,
  active,
  direction,
  onClick,
}: SortableHeaderProps) {
  const Icon = !active || direction === null ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={
        !active || direction === null
          ? 'none'
          : direction === 'asc'
            ? 'ascending'
            : 'descending'
      }
    >
      <button type="button" className="sort-button" onClick={onClick}>
        {label}
        <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </th>
  );
}