export function extractExamNumericPrefix6(examId?: string | null): string {
  if (!examId) return '000000';
  const digits = examId.replace(/\D/g, '');
  if (!digits) return '000000';
  if (digits.length > 6) return digits.slice(-6);
  return digits.padStart(6, '0');
}

export function formatQuestionDisplayId(examId: string | undefined | null, oneBasedIndex: number): string {
  const clamped = Math.min(999, Math.max(1, Math.floor(oneBasedIndex)));
  return `${extractExamNumericPrefix6(examId)}${String(clamped).padStart(3, '0')}`;
}

export function formatOptionDisplayId(questionDisplayId: string, oneBasedOptionIndex: number): string {
  const clamped = Math.min(99, Math.max(1, Math.floor(oneBasedOptionIndex)));
  return `${questionDisplayId}${String(clamped).padStart(2, '0')}`;
}

export interface ExamScheduleState {
  isBeforeStart: boolean;
  isAfterEnd: boolean;
  canOpenNow: boolean;
  startMs: number | null;
  endMs: number | null;
}

export function getExamScheduleState(
  scheduledStartTime?: string | null,
  scheduledEndTime?: string | null,
  nowMs: number = Date.now(),
): ExamScheduleState {
  const startParsed = scheduledStartTime ? new Date(scheduledStartTime).getTime() : NaN;
  const endParsed = scheduledEndTime ? new Date(scheduledEndTime).getTime() : NaN;
  const startMs = Number.isNaN(startParsed) ? null : startParsed;
  const endMs = Number.isNaN(endParsed) ? null : endParsed;

  const isBeforeStart = startMs !== null && nowMs < startMs;
  const isAfterEnd = endMs !== null && nowMs > endMs;

  return {
    isBeforeStart,
    isAfterEnd,
    canOpenNow: !isBeforeStart,
    startMs,
    endMs,
  };
}
