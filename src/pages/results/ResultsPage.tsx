import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Download, ExternalLink, FileSpreadsheet, Search, Trophy } from 'lucide-react';
import { resultsApi } from '@/api/results.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { downloadBlob, extractApiError, formatDate, isStaffRole } from '@/lib/utils';
import { ResultStatus, type Certificate, type ExamResult } from '@/types/result.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

export function ResultsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [tab, setTab] = useState<'results' | 'certificates'>('results');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const resultsQuery = useQuery({
    queryKey: staff ? queryKeys.results.all : queryKeys.results.userResults(user?.userId ?? ''),
    queryFn: () => (staff ? resultsApi.getAll() : resultsApi.getUserResults(user!.userId)),
    enabled: Boolean(user?.userId),
  });

  const certsQuery = useQuery({
    queryKey: staff ? queryKeys.results.allCertificates : queryKeys.results.userCertificates(user?.userId ?? ''),
    queryFn: () => (staff ? resultsApi.getAllCertificates() : resultsApi.getUserCertificates(user!.userId)),
    enabled: Boolean(user?.userId),
  });

  const bulkPublishMutation = useMutation({
    mutationFn: () => resultsApi.bulkPublish(selectedIds),
    onSuccess: () => {
      toast.success('Results published', `${selectedIds.length} result(s) published.`);
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['results'] });
    },
    onError: (err) => toast.error('Bulk publish failed', extractApiError(err).message),
  });

  const exportCsvMutation = useMutation({
    mutationFn: () => resultsApi.exportCsv(),
    onSuccess: (blob) => {
      downloadBlob(blob, 'exam-results.csv');
      toast.success('CSV exported');
    },
    onError: (err) => toast.error('Export failed', extractApiError(err).message),
  });

  const generateCertMutation = useMutation({
    mutationFn: (resultId: string) => resultsApi.generateCertificate(resultId),
    onSuccess: () => {
      toast.success('Certificate generated');
      queryClient.invalidateQueries({ queryKey: ['certificates'] });
    },
    onError: (err) => toast.error('Generation failed', extractApiError(err).message),
  });

  const filteredResults = useMemo(() => {
    return (resultsQuery.data ?? []).filter((r) => {
      if (statusFilter !== '' && r.status !== Number(statusFilter)) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        const hit =
          r.examId.toLowerCase().includes(s) ||
          r.userId.toLowerCase().includes(s) ||
          r.attemptId.toLowerCase().includes(s);
        if (!hit) return false;
      }
      return true;
    });
  }, [resultsQuery.data, statusFilter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const resultColumns: TableColumn<ExamResult>[] = [
    ...(staff
      ? [
          {
            key: 'select',
            header: '',
            render: (r: ExamResult) => (
              <input
                type="checkbox"
                checked={selectedIds.includes(r.id)}
                onChange={() => toggleSelect(r.id)}
                className="h-4 w-4 rounded"
              />
            ),
          },
        ]
      : []),
    {
      key: 'exam',
      header: 'Exam & Candidate',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.examId}</p>
          <p className="font-mono text-xs text-slate-500">User: {r.userId}</p>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      render: (r) => (
        <div>
          <span className="font-bold text-slate-900 dark:text-white">
            {r.totalScore} / {r.maxScore}
          </span>
          <span className="ml-1.5 text-xs text-slate-500">({Math.round(r.percentage)}%)</span>
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) => (
        <Badge variant={r.isPassed ? 'success' : 'danger'}>
          {r.isPassed ? 'Passed' : 'Failed'}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={r.status === ResultStatus.Published ? 'primary' : 'warning'}>
            {ResultStatus[r.status]}
          </Badge>
          {r.isAwaitingAnswerKey && <Badge variant="info">Awaiting Answer Key</Badge>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          {staff && r.isPassed && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => generateCertMutation.mutate(r.id)}
              leftIcon={<Award className="h-3.5 w-3.5" />}
            >
              Issue Cert
            </Button>
          )}
          <Link to={`/results/${r.id}`}>
            <Button size="xs">View Breakdown</Button>
          </Link>
        </div>
      ),
    },
  ];

  const certColumns: TableColumn<Certificate>[] = [
    {
      key: 'code',
      header: 'Verification Code',
      render: (c) => <Badge variant="primary">{c.verificationCode}</Badge>,
    },
    {
      key: 'exam',
      header: 'Exam ID',
      render: (c) => <span className="font-mono font-semibold">{c.examId}</span>,
    },
    {
      key: 'user',
      header: 'Student ID',
      render: (c) => <span className="font-mono">{c.userId}</span>,
    },
    {
      key: 'issued',
      header: 'Issued Date',
      render: (c) => <span>{formatDate(c.issuedAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-2">
          <Link to={`/verify-certificate/${c.verificationCode}`}>
            <Button size="xs" variant="outline" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
              Verify
            </Button>
          </Link>
          <Button
            size="xs"
            onClick={async () => {
              try {
                const blob = await resultsApi.downloadCertificate(c.id);
                downloadBlob(blob, `Certificate_${c.verificationCode}.pdf`);
              } catch (err) {
                toast.error('Download failed', extractApiError(err).message);
              }
            }}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results & Certificates"
        description="Inspect evaluation scores, perform manual grading, publish results, and download verified credentials."
        actions={
          <>
            <Link to="/ranks">
              <Button variant="outline" leftIcon={<Trophy className="h-4 w-4 text-amber-500" />}>
                Ranks &amp; Top 15
              </Button>
            </Link>
            {staff && (
              <>
                {selectedIds.length > 0 && (
                  <Button
                    variant="success"
                    onClick={() => bulkPublishMutation.mutate()}
                    isLoading={bulkPublishMutation.isPending}
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  >
                    Publish Selected ({selectedIds.length})
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => exportCsvMutation.mutate()}
                  isLoading={exportCsvMutation.isPending}
                  leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                >
                  Export CSV
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: 'results', label: 'Exam Results', count: resultsQuery.data?.length ?? 0 },
            { id: 'certificates', label: 'Certificates', count: certsQuery.data?.length ?? 0 },
          ]}
        />

        {tab === 'results' && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Input
              placeholder="Search exam or user ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              placeholder="All Statuses"
              options={[
                { label: 'Pending Calculation', value: ResultStatus.PendingCalculation },
                { label: 'Awaiting Manual Grading', value: ResultStatus.AwaitingManualGrading },
                { label: 'Calculated', value: ResultStatus.Calculated },
                { label: 'Finalized', value: ResultStatus.Finalized },
                { label: 'Published', value: ResultStatus.Published },
              ]}
            />
          </div>
        )}
      </div>

      {resultsQuery.isError && tab === 'results' && (
        <ErrorBanner error={resultsQuery.error} onRetry={() => resultsQuery.refetch()} />
      )}

      <Card>
        {tab === 'results' ? (
          resultsQuery.isLoading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : (
            <DataTable
              data={filteredResults}
              columns={resultColumns}
              rowKey={(r) => r.id}
              emptyState={
                <div className="p-6">
                  <EmptyState
                    icon={<Award className="h-6 w-6" />}
                    title="No exam results found"
                    description="Results appear here after exam attempts are evaluated."
                  />
                </div>
              }
            />
          )
        ) : certsQuery.isLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : (
          <DataTable
            data={certsQuery.data ?? []}
            columns={certColumns}
            rowKey={(c) => c.id}
            emptyState={
              <div className="p-6">
                <EmptyState
                  icon={<Award className="h-6 w-6" />}
                  title="No certificates issued yet"
                  description="Passed exam results can have certificates generated by an Admin."
                />
              </div>
            }
          />
        )}
      </Card>
    </div>
  );
}
