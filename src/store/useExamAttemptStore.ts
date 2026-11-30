import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AttemptTimerResponse, ExamAttempt, SubmitAnswerRequest } from '@/types/exam.types';

export type AttemptSaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export interface AttemptSessionRecoveryState {
  answers: Record<string, SubmitAnswerRequest>;
  revisions: Record<string, number>;
  pendingClientKeys: Record<string, string>;
  pendingQuestionIds: string[];
  flaggedMap: Record<string, boolean>;
  visitedIds: string[];
  saveStatus: AttemptSaveStatus;
  lastSavedAt: string | null;
  lastError: string | null;
  serverOffsetMs: number;
  expiresAtMs: number | null;
  isSubmitting: boolean;
}

const DEFAULT_SESSION_STATE: AttemptSessionRecoveryState = {
  answers: {},
  revisions: {},
  pendingClientKeys: {},
  pendingQuestionIds: [],
  flaggedMap: {},
  visitedIds: [],
  saveStatus: 'idle',
  lastSavedAt: null,
  lastError: null,
  serverOffsetMs: 0,
  expiresAtMs: null,
  isSubmitting: false,
};

function createClientRequestKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

interface ExamAttemptStoreState {
  sessions: Record<string, AttemptSessionRecoveryState>;
  getSession: (attemptId: string) => AttemptSessionRecoveryState;
  hydrateFromServer: (attemptId: string, attempt: ExamAttempt, timer?: AttemptTimerResponse) => void;
  setClockSync: (attemptId: string, serverUtcNow?: string | null, expiresAt?: string | null) => void;
  markVisited: (attemptId: string, questionId: string) => void;
  setFlagLocal: (attemptId: string, questionId: string, flagged: boolean) => void;
  stageLocalAnswer: (
    attemptId: string,
    questionId: string,
    answer: SubmitAnswerRequest,
    isOnline?: boolean,
  ) => { revision: number; clientRequestId: string };
  markQuestionSaved: (attemptId: string, questionId: string, revision: number, savedAtUtc: string) => void;
  markQuestionSaveFailed: (
    attemptId: string,
    questionId: string,
    isOffline: boolean,
    errorMessage: string,
    serverRevision?: number,
  ) => void;
  setSaveStatus: (attemptId: string, status: AttemptSaveStatus, lastError?: string | null) => void;
  setSubmitting: (attemptId: string, submitting: boolean) => void;
  clearAttemptRecovery: (attemptId: string) => void;
}

function updateSession(
  sessions: Record<string, AttemptSessionRecoveryState>,
  attemptId: string,
  updater: (prev: AttemptSessionRecoveryState) => AttemptSessionRecoveryState,
): Record<string, AttemptSessionRecoveryState> {
  const prev = sessions[attemptId] ?? DEFAULT_SESSION_STATE;
  return {
    ...sessions,
    [attemptId]: updater(prev),
  };
}

export const useExamAttemptStore = create<ExamAttemptStoreState>()(
  persist(
    (set, get) => ({
      sessions: {},

      getSession: (attemptId: string) => get().sessions[attemptId] ?? DEFAULT_SESSION_STATE,

      hydrateFromServer: (attemptId, attempt, timer) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => {
            const pendingSet = new Set(prev.pendingQuestionIds);
            const mergedAnswers: Record<string, SubmitAnswerRequest> = { ...prev.answers };

            for (const ans of attempt.answers ?? []) {
              // Keep unsynced local draft intact if still queued for flush
              if (!pendingSet.has(ans.questionId)) {
                mergedAnswers[ans.questionId] = {
                  selectedOption: ans.selectedOption ?? null,
                  selectedOptions: ans.selectedOptions ?? [],
                  textAnswer: ans.textAnswer ?? null,
                  codeAnswer: ans.codeAnswer ?? null,
                };
              }
            }

            const mergedVisited = Array.from(
              new Set([...(attempt.visitedQuestions ?? []), ...prev.visitedIds]),
            );

            const nextOffset =
              timer?.serverUtcNow && !Number.isNaN(Date.parse(timer.serverUtcNow))
                ? Date.parse(timer.serverUtcNow) - Date.now()
                : prev.serverOffsetMs;

            const rawExpiresAt = timer?.expiresAt ?? attempt.expiresAt;
            const nextExpires =
              rawExpiresAt && !Number.isNaN(Date.parse(rawExpiresAt))
                ? Date.parse(rawExpiresAt)
                : prev.expiresAtMs;

            return {
              ...prev,
              answers: mergedAnswers,
              flaggedMap: { ...(attempt.questionFlags ?? {}), ...prev.flaggedMap },
              visitedIds: mergedVisited,
              serverOffsetMs: nextOffset,
              expiresAtMs: nextExpires,
            };
          }),
        })),

      setClockSync: (attemptId, serverUtcNow, expiresAt) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => {
            const nextOffset =
              serverUtcNow && !Number.isNaN(Date.parse(serverUtcNow))
                ? Date.parse(serverUtcNow) - Date.now()
                : prev.serverOffsetMs;
            const nextExpires =
              expiresAt && !Number.isNaN(Date.parse(expiresAt))
                ? Date.parse(expiresAt)
                : prev.expiresAtMs;
            return {
              ...prev,
              serverOffsetMs: nextOffset,
              expiresAtMs: nextExpires,
            };
          }),
        })),

      markVisited: (attemptId, questionId) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => {
            if (prev.visitedIds.includes(questionId)) return prev;
            return { ...prev, visitedIds: [...prev.visitedIds, questionId] };
          }),
        })),

      setFlagLocal: (attemptId, questionId, flagged) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => ({
            ...prev,
            flaggedMap: { ...prev.flaggedMap, [questionId]: flagged },
          })),
        })),

      stageLocalAnswer: (attemptId, questionId, answer, isOnline = true) => {
        const current = get().getSession(attemptId);
        const nextRevision = (current.revisions[questionId] ?? 0) + 1;
        const clientRequestId = createClientRequestKey();

        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => ({
            ...prev,
            answers: { ...prev.answers, [questionId]: answer },
            revisions: { ...prev.revisions, [questionId]: nextRevision },
            pendingClientKeys: { ...prev.pendingClientKeys, [questionId]: clientRequestId },
            pendingQuestionIds: prev.pendingQuestionIds.includes(questionId)
              ? prev.pendingQuestionIds
              : [...prev.pendingQuestionIds, questionId],
            saveStatus: isOnline ? 'saving' : 'offline',
            lastError: null,
          })),
        }));

        return { revision: nextRevision, clientRequestId };
      },

      markQuestionSaved: (attemptId, questionId, revision, savedAtUtc) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => {
            const nextPending = prev.pendingQuestionIds.filter((id) => id !== questionId);
            const nextClientKeys = { ...prev.pendingClientKeys };
            delete nextClientKeys[questionId];
            return {
              ...prev,
              revisions: {
                ...prev.revisions,
                [questionId]: Math.max(prev.revisions[questionId] ?? 0, revision),
              },
              pendingQuestionIds: nextPending,
              pendingClientKeys: nextClientKeys,
              saveStatus: nextPending.length === 0 ? 'saved' : prev.saveStatus,
              lastSavedAt: savedAtUtc,
              lastError: null,
            };
          }),
        })),

      markQuestionSaveFailed: (attemptId, questionId, isOffline, errorMessage, serverRevision) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => ({
            ...prev,
            revisions:
              serverRevision !== undefined
                ? {
                    ...prev.revisions,
                    [questionId]: Math.max(prev.revisions[questionId] ?? 0, serverRevision),
                  }
                : prev.revisions,
            saveStatus: isOffline ? 'offline' : 'error',
            lastError: errorMessage,
          })),
        })),

      setSaveStatus: (attemptId, status, lastError = null) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => ({
            ...prev,
            saveStatus: status,
            lastError,
          })),
        })),

      setSubmitting: (attemptId, submitting) =>
        set((state) => ({
          sessions: updateSession(state.sessions, attemptId, (prev) => ({
            ...prev,
            isSubmitting: submitting,
          })),
        })),

      clearAttemptRecovery: (attemptId) =>
        set((state) => {
          const next = { ...state.sessions };
          delete next[attemptId];
          return { sessions: next };
        }),
    }),
    {
      name: 'exam-attempt-recovery-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ sessions: state.sessions }),
    },
  ),
);
