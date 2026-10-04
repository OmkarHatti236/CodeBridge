import React from 'react';
import type { SubmissionStatus } from '../../types';

export const StatusBadge: React.FC<{ status: SubmissionStatus | string }> = ({ status }) => {
  const norm = (status || 'PENDING').toUpperCase();

  let styles = 'bg-slate-500/10 text-slate-400 border-slate-500/20';

  if (norm === 'ACCEPTED' || norm === 'COMPLETED') {
    styles = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  } else if (norm === 'WRONG_ANSWER' || norm === 'FAILED' || norm === 'RUNTIME_ERROR' || norm === 'COMPILATION_ERROR') {
    styles = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  } else if (norm === 'TIME_LIMIT_EXCEEDED' || norm === 'MEMORY_LIMIT_EXCEEDED' || norm === 'REVISION_REQUESTED') {
    styles = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  } else if (norm === 'RUNNING' || norm === 'IN_PROGRESS' || norm === 'UNDER_REVIEW') {
    styles = 'bg-sky-500/15 text-sky-400 border-sky-500/30 animate-pulse';
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${styles}`}>
      {norm.replace(/_/g, ' ')}
    </span>
  );
};
