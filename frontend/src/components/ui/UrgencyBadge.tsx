import type { UrgencyLevel } from '@/types';
import { URGENCY_CONFIG } from '@/types';

interface UrgencyBadgeProps {
  level: UrgencyLevel;
  showLabel?: boolean;
  pulse?: boolean;
}

export default function UrgencyBadge({ level, showLabel = true, pulse = false }: UrgencyBadgeProps) {
  const config = URGENCY_CONFIG[level];
  return (
    <span
      className={`badge badge-${level} ${pulse && level === 'emergency' ? 'badge-emergency' : ''}`}
    >
      {config.emoji}{showLabel && ` ${config.label}`}
    </span>
  );
}
