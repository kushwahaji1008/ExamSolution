import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Edit3, Globe, Lock } from 'lucide-react';
import { resultsApi } from '@/api/results.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatDate, isAdminRole, isStaffRole } from '@/lib/utils';
import { ResultStatus, type QuestionGrade } from '@/types/result.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

export function ResultDetailPage() {
  const { resultId = '' } = useParams<{ resultId: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const [gradingTarget, setGradingTarget] = useState<QuestionGrade | null>(null);
  const [scoreInput, setScoreInput] = useState(0);
  const [overrideReason, setOverrideReason] = useState('');

  const resultQuery = useQuery({
    queryKey: queryKeys.results.detail(resultId),
    queryFn: () => resultsApi.getById(resultId),
    enabled: Boolean(resultId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.results.detail(resultId) });
    queryClient.invalidateQueries({ queryKey: ['results'] });
  };

  const lifecycleMutation = useMutation({
    mutationFn: (action: 'calculate' | 'finalize' | 'unfinalize' | 'publish' | 'unpublish') =>
      resultsApi[action](resultId),
    onSuccess: (_, action) => {
      toast.success(`Result ${action}d`);
      refresh();
    },
    onError: (err) => toast.error('Action failed', extractApiError(err).message),
  });

  const gradeMutation = useMutation({
    mutationFn: () => {
      if (!gradingTarget) throw new Error('No question selected');
      if (overrideReason.trim()) {
        return resultsApi.overrideGrade(
          resultId,
          gradingTarget.questionId,
          Number(scoreInput),
          overrideReason.trim(),
        );
      }
      return resultsApi.gradeQuestion(resultId, gradingTarget.questionId, Number(scoreInput));
    },
    onSuccess: () => {
      toast.success('Score updated');
      setGradingTarget(null);
      setOverrideReason('');
      refresh();
    },
    onError: (err) => toast.error('Grading failed', extractApiError(err).message),
  });

  const certMutation = useMutation({
    mutationFn: () => resultsApi.generateCertificate(resultId),
    onSuccess: (cert) => {
      toast.success('Certificate generated', `Code: ${cert.verificationCode}`);
      queryClient.invalidateQueries({ queryKey: ['certificates'] });
    },
    onError: (err) => toast.error('Certificate generation failed', extractApiError(err).message),
  });

  if (resultQuery.isLoading) return <Skeleton className="h-96 w-full" />;
  if (resultQuery.isError || !resultQuery.data) {
    return <ErrorBanner error={resultQuery.error} onRetry={() => resultQuery.refetch()} />;
  }

  const res = resultQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Results', to: '/results' }, { label: res.examId }]}
        title={`Exam Result · ${res.examId}`}
        description={`Candidate ${res.userId} · Attempt ${res.attemptId}`}
        actions={
          staff && (
            <>
              <Button size="sm" variant="outline" onClick={() => lifecycleMutation.mutate('calculate')}>
                Recalculate
              </Button>
              {res.status !== ResultStatus.Finalized && res.status !== ResultStatus.Published && (
                <Button size="sm" variant="outline" onClick={() => lifecycleMutation.mutate('finalize')} leftIcon={<Lock className="h-3.5 w-3.5" />}>
                  Finalize
                </Button>
              )}
              {res.status === ResultStatus.Finalized && (
                <Button size="sm" variant="outline" onClick={() => lifecycleMutation.mutate('unfinalize')}>
                  Unfinalize
                </Button>
              )}
              {res.status !== ResultStatus.Published ? (
                <Button size="sm" variant="success" onClick={() => lifecycleMutation.mutate('publish')} leftIcon={<Globe className="h-3.5 w-3.5" />}>
                  Publish
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => lifecycleMutation.mutate('unpublish')}>
                  Unpublish
                </Button>
              )}
              {admin && res.isPassed && (
                <Button size="sm" onClick={() => certMutation.mutate()} leftIcon={<Award className="h-3.5 w-3.5" />}>
                  Generate Certificate
                </Button>
              )}
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardBody>
            <p className="text-xs text-slate-500">Total Score</p>
            <p className="mt-1 text-2xl font-bold">
              {res.totalScore} / {res.maxScore}
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs text-slate-500">Percentage</p>
            <p className="mt-1 text-2xl font-bold">{res.percentage.toFixed(1)}%</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs text-slate-500">Outcome (Pass ≥ {res.passingScore})</p>
            <div className="mt-2">
              <Badge variant={res.isPassed ? 'success' : 'danger'}>
                {res.isPassed ? 'Passed' : 'Failed'}
              </Badge>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs text-slate-500">Workflow Status</p>
            <div className="mt-2">
              <Badge variant="primary">{ResultStatus[res.status]}</Badge>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {res.publishedAt ? `Published ${formatDate(res.publishedAt)}` : 'Not published'}
            </p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Question-by-Question Breakdown" />
        <CardBody className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {res.breakdown.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No question grade breakdown stored.</p>
          ) : (
            res.breakdown.map((q) => (
              <div
                key={q.questionId}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
              >
                <div>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    Question {q.questionId}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {q.needsManualGrading && <Badge variant="warning">Needs Manual Grading</Badge>}
                    {q.isCorrect && (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                      </span>
                    )}
                    {q.overrideReason && <span>Override: {q.overrideReason}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold">
                    {q.score} / {q.maxScore}
                  </span>
                  {staff && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setGradingTarget(q);
                        setScoreInput(q.score);
                        setOverrideReason('');
                      }}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Grade / Override
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      <Modal
        open={Boolean(gradingTarget)}
        onClose={() => setGradingTarget(null)}
        title={`Grade Question ${gradingTarget?.questionId ?? ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setGradingTarget(null)}>
              Cancel
            </Button>
            <Button isLoading={gradeMutation.isPending} onClick={() => gradeMutation.mutate()}>
              Save Score
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label={`Score (Max ${gradingTarget?.maxScore ?? 0})`}
            type="number"
            step="0.5"
            min={0}
            max={gradingTarget?.maxScore}
            value={scoreInput}
            onChange={(e) => setScoreInput(Number(e.target.value))}
          />
          <Input
            label="Override Reason (Optional)"
            placeholder="Leave empty for standard manual grade"
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
