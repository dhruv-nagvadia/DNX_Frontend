import { Check, Clock, RotateCcw } from 'lucide-react';

import { Pill } from '@/components/Pill';
import { ApprovalStatus } from '@/redux/api/provider/types';

/** Where a business is in Saral's review, as the owner reads it. Callers handle "blocked" separately. */
export function ApprovalPill({ status, className }: { status: ApprovalStatus; className?: string }) {
  if (status === 'APPROVED') {
    return (
      <Pill tone="green" className={className}>
        <Check size={15} aria-hidden="true" />
        Approved
      </Pill>
    );
  }
  if (status === 'REJECTED') {
    return (
      <Pill tone="red" className={className}>
        <RotateCcw size={15} aria-hidden="true" />
        Needs changes
      </Pill>
    );
  }
  return (
    <Pill tone="orange" className={className}>
      <Clock size={15} aria-hidden="true" />
      Waiting for review
    </Pill>
  );
}
