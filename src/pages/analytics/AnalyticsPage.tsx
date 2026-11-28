import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Download, FilePlus2, Play, Trash2 } from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { examsApi } from '@/api/exams.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { downloadBlob, extractApiError, formatDate, isAdminRole, isStaffRole } from '@/lib/utils';
import { ReportStatus } from '@/types/analytics.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { BarChart } from '@/components/ui/Charts';
import { StatCard } from '@/components/ui/StatCard';
import { BackendNotice } from '@/components/ui/BackendNotice';
import { EmptyState } from '@/components/ui/EmptyState';

export function AnalyticsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const [selectedExamId, setSelectedExamId] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportName, setReportName] = useState('');
  const [reportType, setReportType] = useState('ExamPerformance');

  const userAnalyticsQuery = useQuery({
    queryKey: queryKeys.analytics.user(user?.userId ?? ''),
    queryFn: () => analyticsApi.getUserAnalytics(user!.userId),
    enabled: Boolean(user?.userId),
  });

  const examsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
    enabled: staff,
  });

  const activeExamId = selectedExamId || examsQuery.data?.[0]?.examId || '';

  const examAnalyticsQuery = useQuery({
    queryKey: queryKeys.analytics.exam(activeExamId),
    queryFn: () => analyticsApi.getExamAnalytics(activeExamId),
    enabled: staff && Boolean(activeExamId),
  });

  const reportsQuery = useQuery({
    queryKey: queryKeys.analytics.reports,
    queryFn: analyticsApi.getReports,
    enabled: staff,
  });

  const platformQuery = useQuery({
    queryKey: queryKeys.analytics.platform,
    queryFn: analyticsApi.getPlatformOverview,
    enabled: admin,
  });

  const createReportMutation = useMutation({
    mutationFn: () =>
      analyticsApi.createReport({
        name: reportName.trim(),
        type: reportType,
        filters: activeExamId ? { examId: activeExamId } : {},
      }),
    onSuccess: () => {
      toast.success('Report created');
      setReportName('');
      setReportModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.reports });
    },
    onError: (err) => toast.error('Failed to create report', extractApiError(err).message),
  });

  const generateReportMutation = useMutation({
    mutationFn: (reportId: string) => analyticsApi.generateReport(reportId),
    onSuccess: () => {
      toast.success('Report generated');
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.reports });
    },
    onError: (err) => toast.error('Generation failed', extractApiError(err).message),
  });

  const deleteReportMutation = useMutation({
    mutationFn: (reportId: string) => analyticsApi.deleteReport(reportId),
    onSuccess: () => {
      toast.success('Report deleted');
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.reports });
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  const ua = userAnalyticsQuery.data;
  const ea = examAnalyticsQuery.data;

  const bellCurveData = (ea?.distribution?.bellCurveData ?? []).map((val, i) => ({
    label: `Band ${i + 1}`,
    value: val,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Offline Reports"
        description="Review performance metrics, topic strengths, score distributions, and exportable reports."
        actions={
          staff && (
            <Button onClick={() => setReportModalOpen(true)} leftIcon={<FilePlus2 className="h-4 w-4" />}>
              Create Report
            </Button>
          )
        }
      />

      <BackendNotice
        title="AnalyticsService Data Note"
        message="Analytics metric endpoints (performance, distribution, strengths/weaknesses) return baseline values from AnalyticsService controllers, while Offline Reports CRUD persists directly to MongoDB."
      />

      {/* Personal Analytics */}
      {ua && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Accuracy"
            value={ua.accuracy.overallAccuracy}
            subtitle={`Percentile: ${ua.performance.percentile}th`}
            icon={<BarChart3 className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Course Completion"
            value={ua.progress.courseCompletionRate}
            subtitle={`GPA: ${ua.performance.gpa}`}
            icon={<BarChart3 className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Attempts & Pass"
            value={`${ua.attempts.passed} / ${ua.attempts.totalAttempts}`}
            subtitle={`Total Score: ${ua.summary.totalScore}`}
            icon={<BarChart3 className="h-5 w-5" />}
            accent="sky"
          />
          <StatCard
            label="Study Time"
            value={`${ua.timeSpent.totalHours}h`}
            subtitle={admin ? `Uptime: ${platformQuery.data?.uptime ?? '99.9%'}` : 'Tracked learning time'}
            icon={<BarChart3 className="h-5 w-5" />}
            accent="amber"
          />
        </div>
      )}

      {ua && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader title="Top Strengths" />
            <CardBody className="flex flex-wrap gap-2">
              {ua.strengths.topTopics.map((t) => (
                <Badge key={t} variant="success">
                  {t}
                </Badge>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Focus Areas (Weaknesses)" />
            <CardBody className="flex flex-wrap gap-2">
              {ua.weaknesses.weakTopics.map((t) => (
                <Badge key={t} variant="warning">
                  {t}
                </Badge>
              ))}
            </CardBody>
          </Card>
        </div>
      )}

      {staff && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Exam Score Distribution"
              action={
                <div className="w-52">
                  <Select
                    value={activeExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    placeholder="Select Exam"
                    options={(examsQuery.data ?? []).map((ex) => ({
                      label: `${ex.examId} — ${ex.title}`,
                      value: ex.examId,
                    }))}
                  />
                </div>
              }
            />
            <CardBody className="space-y-4">
              {ea ? (
                <>
                  <div className="grid grid-cols-3 gap-3 text-center text-xs">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <p className="text-slate-500">Avg Score</p>
                      <p className="mt-1 text-base font-bold">{ea.performance.averageScore}%</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <p className="text-slate-500">Completion</p>
                      <p className="mt-1 text-base font-bold">{ea.completion.completionRate}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <p className="text-slate-500">Avg Time</p>
                      <p className="mt-1 text-base font-bold">{ea.timing.averageCompletionTime}</p>
                    </div>
                  </div>
                  <BarChart data={bellCurveData} height={180} />
                </>
              ) : (
                <p className="text-sm text-slate-500">Select an exam to inspect analytics.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Offline Reports" description="MongoDB-persisted report jobs" />
            <CardBody className="space-y-3">
              {(reportsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  title="No reports created"
                  description="Generate an exam performance or revenue report."
                  action={
                    <Button size="sm" onClick={() => setReportModalOpen(true)}>
                      Create Report
                    </Button>
                  }
                />
              ) : (
                (reportsQuery.data ?? []).map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
                  >
                    <div>
                      <p className="font-semibold">{rep.name}</p>
                      <p className="text-xs text-slate-500">
                        {rep.type} · {formatDate(rep.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={rep.status === ReportStatus.Completed ? 'success' : 'warning'}>
                        {ReportStatus[rep.status]}
                      </Badge>
                      {rep.status !== ReportStatus.Completed ? (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => generateReportMutation.mutate(rep.id)}
                          leftIcon={<Play className="h-3.5 w-3.5" />}
                        >
                          Generate
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          onClick={async () => {
                            try {
                              const blob = await analyticsApi.downloadReport(rep.id);
                              downloadBlob(blob, `${rep.name}.pdf`);
                            } catch (err) {
                              toast.error('Download failed', extractApiError(err).message);
                            }
                          }}
                          leftIcon={<Download className="h-3.5 w-3.5" />}
                        >
                          PDF
                        </Button>
                      )}
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => deleteReportMutation.mutate(rep.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>
      )}

      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Create Analytics Report"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReportModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!reportName.trim()}
              isLoading={createReportMutation.isPending}
              onClick={() => createReportMutation.mutate()}
            >
              Create Report
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Report Name"
            placeholder="e.g. Q4 Midterm Summary"
            value={reportName}
            onChange={(e) => setReportName(e.target.value)}
          />
          <Select
            label="Report Type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            options={[
              { label: 'Exam Performance', value: 'ExamPerformance' },
              { label: 'Student Progress', value: 'StudentProgress' },
              { label: 'Revenue Summary', value: 'Revenue' },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
