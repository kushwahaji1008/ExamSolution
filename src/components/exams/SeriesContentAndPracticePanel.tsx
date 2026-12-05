import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckCircle2, FileText, PlayCircle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError, formatDurationSeconds } from '@/lib/utils';
import { CurriculumType, type MediaAccessResponse } from '@/types/course.types';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { ProtectedMediaViewerModal } from '@/components/media/ProtectedMediaViewer';

export function SeriesMaterialsTab({ seriesId, canManage, hasAccess }: { seriesId: string; canManage: boolean; hasAccess: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'Note' | 'Pdf' | 'Video' | 'StudyMaterial'>('Note');
  const [contentUrl, setContentUrl] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [notePreview, setNotePreview] = useState<{ title: string; html: string } | null>(null);
  const [viewerAccess, setViewerAccess] = useState<MediaAccessResponse | null>(null);

  const materialsQuery = useQuery({
    queryKey: ['exam-series', 'materials', seriesId],
    queryFn: () => examsApi.getSeriesMaterials(seriesId),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      examsApi.addSeriesMaterial(seriesId, {
        title: title.trim(),
        type,
        contentUrl: contentUrl.trim() || undefined,
        contentHtml: contentHtml.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Material added');
      setAddOpen(false);
      setTitle('');
      setContentUrl('');
      setContentHtml('');
      queryClient.invalidateQueries({ queryKey: ['exam-series', 'materials', seriesId] });
    },
    onError: (err) => toast.error('Failed to add material', extractApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => examsApi.deleteSeriesMaterial(seriesId, id),
    onSuccess: () => {
      toast.info('Material deleted');
      queryClient.invalidateQueries({ queryKey: ['exam-series', 'materials', seriesId] });
    },
  });

  const openMaterial = async (matId: string, matType: string) => {
    try {
      const res = await examsApi.getSeriesMaterialMediaAccess(seriesId, matId);
      if (matType === 'Note' && res.contentHtml) {
        setNotePreview({ title: res.title, html: res.contentHtml });
        return;
      }
      if (res.streamUrl) {
        setViewerAccess({
          streamUrl: res.streamUrl,
          isLocalHosted: res.provider !== 'youtube',
          itemType: matType === 'Video' ? CurriculumType.Video : CurriculumType.Document,
          title: res.title,
          durationSeconds: 0,
          watermarkText: res.watermarkText ?? '',
          expiresAt: new Date(Date.now() + 900_000).toISOString(),
        });
      }
    } catch (err) {
      toast.error('Cannot open material', extractApiError(err).message);
    }
  };

  const materials = materialsQuery.data?.materials ?? [];

  return (
    <Card>
      <CardHeader
        title={`Study Materials & Notes (${materials.length})`}
        description="Notes, PDF guides, and YouTube lectures scoped to this Exam Series"
        action={
          canManage && (
            <Button size="xs" onClick={() => setAddOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add Material
            </Button>
          )
        }
      />
      <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
        {materials.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No study materials uploaded for this series yet.</p>
        ) : (
          materials.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 text-sm sm:flex-nowrap sm:gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {m.type === 'Video' ? (
                  <PlayCircle className="h-4 w-4 shrink-0 text-indigo-500" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-sky-500" />
                )}
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-white">{m.title}</p>
                  <p className="text-xs text-slate-500">
                    {m.type} {m.durationSeconds > 0 ? `· ${formatDurationSeconds(m.durationSeconds)}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!m.isLocked || hasAccess || canManage ? (
                  <Button size="xs" variant="outline" onClick={() => void openMaterial(m.id, m.type)}>
                    Open
                  </Button>
                ) : (
                  <Badge variant="neutral">Locked</Badge>
                )}
                {canManage && (
                  <button
                    type="button"
                    aria-label={`Delete ${m.title}`}
                    onClick={() => deleteMutation.mutate(m.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </CardBody>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Series Study Material" size="sm">
        <div className="space-y-3">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select
            label="Type"
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
            options={[
              { label: 'Note / Text Revision', value: 'Note' },
              { label: 'PDF Document URL', value: 'Pdf' },
              { label: 'YouTube Video Lecture', value: 'Video' },
              { label: 'Study Material Link', value: 'StudyMaterial' },
            ]}
          />
          {type === 'Note' ? (
            <Textarea label="Revision Note Content" rows={4} value={contentHtml} onChange={(e) => setContentHtml(e.target.value)} />
          ) : (
            <Input label={type === 'Video' ? 'YouTube URL' : 'Document / PDF URL'} value={contentUrl} onChange={(e) => setContentUrl(e.target.value)} />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="xs" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button size="xs" isLoading={addMutation.isPending} onClick={() => addMutation.mutate()} disabled={!title.trim()}>
              Save Material
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(notePreview)} onClose={() => setNotePreview(null)} title={notePreview?.title ?? 'Study Note'} size="md">
        <div className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{notePreview?.html}</div>
      </Modal>

      <ProtectedMediaViewerModal onClose={() => setViewerAccess(null)} access={viewerAccess} />
    </Card>
  );
}

interface PracticeSession {
  sessionId: string;
  status: string;
  totalQuestions: number;
  correctCount: number;
  percentage: number;
  items: Array<{
    questionId: string;
    questionNo: number;
    questionText: string;
    options: Array<{ id: string; text: string }>;
    isCorrect?: boolean;
    correctAnswer?: string;
    explanation?: string;
  }>;
}

export function SeriesPracticeTab({ seriesId }: { seriesId: string }) {
  const toast = useToast();
  const [subjectId, setSubjectId] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [activeSession, setActiveSession] = useState<PracticeSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const catalogQuery = useQuery({
    queryKey: ['exam-series', 'practice-catalog', seriesId],
    queryFn: () => examsApi.getSeriesPracticeCatalog(seriesId),
  });

  const startMutation = useMutation({
    mutationFn: () => examsApi.startSeriesPractice(seriesId, { subjectId: subjectId || undefined, questionCount }),
    onSuccess: (s: PracticeSession) => {
      setActiveSession(s);
      setAnswers({});
    },
    onError: (err) => toast.error('Cannot start practice', extractApiError(err).message),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      examsApi.submitSeriesPractice(seriesId, activeSession!.sessionId, {
        answers: Object.entries(answers).map(([questionId, selectedOption]) => ({ questionId, selectedOption })),
      }),
    onSuccess: (graded: PracticeSession) => {
      setActiveSession(graded);
      toast.success('Practice completed', `Score: ${graded.correctCount}/${graded.totalQuestions} (${graded.percentage}%)`);
    },
    onError: (err) => toast.error('Submit failed', extractApiError(err).message),
  });

  return (
    <Card>
      <CardHeader title="Series Topic Practice Tests" description="Generate instant practice quizzes from the verified Question Bank" />
      <CardBody className="space-y-4">
        {!activeSession ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
            <Select
              label="Subject (Optional)"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              options={[
                { label: 'All Available Subjects', value: '' },
                ...((catalogQuery.data?.subjects ?? []) as Array<{ id: string; name: string; questionCount: number }>).map((s) => ({
                  label: `${s.name} (${s.questionCount})`,
                  value: s.id,
                })),
              ]}
            />
            <Input
              label="Questions"
              type="number"
              min={1}
              max={30}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value) || 5)}
            />
            <Button size="md" className="w-full sm:w-auto" isLoading={startMutation.isPending} onClick={() => startMutation.mutate()} leftIcon={<Sparkles className="h-4 w-4" />}>
              Generate Practice Quiz
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant={activeSession.status === 'Completed' ? 'success' : 'info'}>
                <BookOpen className="h-3 w-3" /> {activeSession.sessionId} · {activeSession.status}
                {activeSession.status === 'Completed' ? ` (${activeSession.correctCount}/${activeSession.totalQuestions})` : ''}
              </Badge>
              <Button size="xs" variant="outline" onClick={() => setActiveSession(null)}>
                New Quiz
              </Button>
            </div>
            {activeSession.items.map((item) => (
              <div key={item.questionId} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                <p className="font-semibold">
                  Q{item.questionNo}. {item.questionText}
                </p>
                <div className="mt-2 space-y-1.5">
                  {item.options.map((opt) => (
                    <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="radio"
                        name={item.questionId}
                        disabled={activeSession.status === 'Completed'}
                        checked={answers[item.questionId] === opt.id}
                        onChange={() => setAnswers((p) => ({ ...p, [item.questionId]: opt.id }))}
                      />
                      <span>{opt.text}</span>
                      {activeSession.status === 'Completed' && item.correctAnswer === opt.id && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      )}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {activeSession.status !== 'Completed' && (
              <Button size="sm" isLoading={submitMutation.isPending} onClick={() => submitMutation.mutate()}>
                Submit Practice Quiz
              </Button>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
