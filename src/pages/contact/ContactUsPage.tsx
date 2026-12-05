import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  HelpCircle,
  Inbox,
  Layers,
  Mail,
  MessageSquarePlus,
  Send,
  Wrench,
} from 'lucide-react';
import { contactApi } from '@/api/contact.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { extractApiError, formatDate, isAdminRole } from '@/lib/utils';
import {
  SupportRequestStatus,
  SupportRequestType,
  type SupportRequestItem,
} from '@/types/contact.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Tabs } from '@/components/ui/Tabs';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { SeoHead } from '@/components/seo/SeoHead';

const requestTypeMeta: Record<
  SupportRequestType,
  { label: string; desc: string; icon: typeof HelpCircle }
> = {
  [SupportRequestType.NeedHelp]: {
    label: 'Need Help & Support',
    desc: 'Exam rules, account help, password, or general assistance.',
    icon: HelpCircle,
  },
  [SupportRequestType.RequestCourse]: {
    label: 'Request a Course',
    desc: 'Ask us to launch a new course topic or curriculum track.',
    icon: BookOpen,
  },
  [SupportRequestType.RequestExamSeries]: {
    label: 'Request Exam Series',
    desc: 'Request mock tests, competitive exam bundles, or practice series.',
    icon: Layers,
  },
  [SupportRequestType.TechnicalIssue]: {
    label: 'Technical Issue',
    desc: 'Report PDF, video, proctoring, or browser issues.',
    icon: Wrench,
  },
  [SupportRequestType.BillingAndCoins]: {
    label: 'Billing & Wallet Coins',
    desc: 'Questions about coin credits, referrals, or enrollments.',
    icon: Coins,
  },
  [SupportRequestType.Other]: {
    label: 'Other Inquiry',
    desc: 'Partnerships, institutional onboarding, or feedback.',
    icon: MessageSquarePlus,
  },
};

const statusBadge = (status: SupportRequestStatus) => {
  switch (status) {
    case SupportRequestStatus.Resolved:
      return <Badge variant="success">Resolved</Badge>;
    case SupportRequestStatus.InReview:
      return <Badge variant="primary">In Review</Badge>;
    case SupportRequestStatus.Closed:
      return <Badge variant="neutral">Closed</Badge>;
    default:
      return <Badge variant="warning">Open</Badge>;
  }
};

export function ContactUsPage() {
  const { user, isAuthenticated } = useAuth();
  const admin = isAdminRole(user?.role);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'submit' | 'my' | 'inbox'>('submit');
  const [requestType, setRequestType] = useState<SupportRequestType>(SupportRequestType.NeedHelp);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [requestedItemTitle, setRequestedItemTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<SupportRequestItem | null>(null);

  // Admin inbox state
  const [adminSearch, setAdminSearch] = useState('');
  const debouncedAdminSearch = useDebounce(adminSearch, 250);
  const [adminTypeFilter, setAdminTypeFilter] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState('');
  const [reviewTarget, setReviewTarget] = useState<SupportRequestItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<SupportRequestStatus>(SupportRequestStatus.InReview);
  const [reviewNote, setReviewNote] = useState('');

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.fullName || '');
      setEmail((prev) => prev || user.email || '');
      setPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  const myRequestsQuery = useQuery({
    queryKey: ['contact', 'my', user?.userId],
    queryFn: contactApi.getMyRequests,
    enabled: isAuthenticated && tab === 'my',
  });

  const adminRequestsQuery = useQuery({
    queryKey: ['contact', 'admin', debouncedAdminSearch, adminTypeFilter, adminStatusFilter],
    queryFn: () =>
      contactApi.getAllRequests({
        ...(debouncedAdminSearch.trim() ? { search: debouncedAdminSearch.trim() } : {}),
        ...(adminTypeFilter !== '' ? { type: Number(adminTypeFilter) as SupportRequestType } : {}),
        ...(adminStatusFilter !== '' ? { status: Number(adminStatusFilter) as SupportRequestStatus } : {}),
        page: 1,
        pageSize: 50,
      }),
    enabled: admin && tab === 'inbox',
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      contactApi.submitRequest({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        requestType,
        requestedItemTitle: requestedItemTitle.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
      }),
    onSuccess: (res) => {
      setSubmittedTicket(res.ticket);
      toast.success('Request submitted!', res.message);
      setRequestedItemTitle('');
      setSubject('');
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['contact'] });
    },
    onError: (err) => toast.error('Could not submit request', extractApiError(err).message),
  });

  const updateStatusMutation = useMutation({
    mutationFn: () => {
      if (!reviewTarget) throw new Error('No ticket selected');
      return contactApi.updateStatus(reviewTarget.id, {
        status: reviewStatus,
        adminNote: reviewNote.trim() || undefined,
      });
    },
    onSuccess: (res) => {
      toast.success('Ticket updated', res.message);
      setReviewTarget(null);
      setReviewNote('');
      queryClient.invalidateQueries({ queryKey: ['contact'] });
    },
    onError: (err) => toast.error('Update failed', extractApiError(err).message),
  });

  const needsItemName =
    requestType === SupportRequestType.RequestCourse ||
    requestType === SupportRequestType.RequestExamSeries;

  const canSubmit =
    fullName.trim().length >= 2 &&
    email.trim().includes('@') &&
    subject.trim().length >= 3 &&
    message.trim().length >= 10;

  return (
    <div className="space-y-6">
      <SeoHead
        title="Contact Us & Request Courses or Exam Series | ExamSolution"
        description="Need help with your account or exams, or want to request a new Course or Exam Series? Reach our academic support team directly."
        keywords="contact ExamSolution, request course, request exam series, exam support, student help desk"
        canonicalPath="/contact"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: 'Contact ExamSolution & Course / Exam Series Requests',
          description:
            'Official support portal to ask for assistance or request new Courses and Exam Series.',
        }}
      />

      <PageHeader
        title="Contact Us & Content Requests"
        description="Need help with the platform, or want us to add a new Course or Exam Series? Send us a request right here."
      />

      {isAuthenticated && (
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: 'submit', label: 'New Inquiry / Request', icon: <Send className="h-4 w-4" /> },
            { id: 'my', label: 'My Requests', icon: <Clock className="h-4 w-4" /> },
            ...(admin
              ? [{ id: 'inbox' as const, label: 'Admin Requests Inbox', count: adminRequestsQuery.data?.totalRecords, icon: <Inbox className="h-4 w-4" /> }]
              : []),
          ]}
        />
      )}

      {tab === 'submit' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <Card>
              <CardHeader
                title="How Can We Help You?"
                description="Choose a request type so we route it straight to the right academic or support team."
              />
              <CardBody className="space-y-5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    SupportRequestType.NeedHelp,
                    SupportRequestType.RequestCourse,
                    SupportRequestType.RequestExamSeries,
                  ].map((t) => {
                    const meta = requestTypeMeta[t];
                    const Icon = meta.icon;
                    const active = requestType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setRequestType(t)}
                        className={`flex cursor-pointer flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-500 dark:bg-indigo-950/40'
                            : 'border-slate-200 hover:border-indigo-300 dark:border-slate-800'
                        }`}
                      >
                        <Icon className={`h-5 w-5 ${active ? 'text-indigo-600' : 'text-slate-500'}`} />
                        <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                          {meta.label}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {meta.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {submittedTicket && (
                  <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold">
                          Request Submitted · Ticket {submittedTicket.referenceCode}
                        </p>
                        <p className="mt-0.5 text-xs">
                          We received your request &ldquo;{submittedTicket.subject}&rdquo;.
                          {isAuthenticated && ' You can track its progress anytime in My Requests.'}
                        </p>
                      </div>
                    </div>
                    <Button size="xs" variant="outline" onClick={() => setSubmittedTicket(null)}>
                      Dismiss
                    </Button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (canSubmit) submitMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Your Full Name*"
                      placeholder="e.g. Priya Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <Input
                      label="Email Address*"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      label="Inquiry Category"
                      value={requestType}
                      onChange={(e) => setRequestType(Number(e.target.value) as SupportRequestType)}
                      options={Object.entries(requestTypeMeta).map(([val, m]) => ({
                        value: Number(val),
                        label: m.label,
                      }))}
                    />
                    <Input
                      label="Phone / WhatsApp (Optional)"
                      placeholder="+91 98XXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  {needsItemName && (
                    <Input
                      label={
                        requestType === SupportRequestType.RequestCourse
                          ? 'Requested Course Title / Syllabus'
                          : 'Requested Exam Series / Target Exam'
                      }
                      placeholder={
                        requestType === SupportRequestType.RequestCourse
                          ? 'e.g. Complete GATE CS 2027 Foundation Course'
                          : 'e.g. SSC CGL Tier-II Full Mock Test Series (20 Tests)'
                      }
                      value={requestedItemTitle}
                      onChange={(e) => setRequestedItemTitle(e.target.value)}
                    />
                  )}

                  <Input
                    label="Subject*"
                    placeholder={
                      requestType === SupportRequestType.RequestCourse
                        ? 'Course request summary...'
                        : requestType === SupportRequestType.RequestExamSeries
                          ? 'Exam series request summary...'
                          : 'How can our support team assist you?'
                    }
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />

                  <Textarea
                    label="Details / Message* (min 10 characters)"
                    rows={5}
                    placeholder={
                      needsItemName
                        ? 'Share syllabus topics, target difficulty, preferred language, or schedule details...'
                        : 'Describe your question or issue with any Course ID / Exam ID / Attempt details...'
                    }
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-slate-500">
                      Administrators review support tickets and course/series requests daily.
                    </p>
                    <Button
                      type="submit"
                      className="w-full shrink-0 sm:w-auto"
                      disabled={!canSubmit}
                      isLoading={submitMutation.isPending}
                      leftIcon={<Send className="h-4 w-4" />}
                    >
                      Submit Request
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card>
              <CardHeader title="Direct Support Channels" />
              <CardBody className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Support Desk</p>
                    <p className="text-xs text-slate-500">Typical response within 24 business hours</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Course Requests</p>
                    <p className="text-xs text-slate-500">Suggest subjects, certifications, or video modules.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Exam Series Requests</p>
                    <p className="text-xs text-slate-500">Request mock bundles or section-weighted tests.</p>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {tab === 'my' && isAuthenticated && (
        <Card>
          <CardHeader title="My Submitted Help & Content Requests" />
          <CardBody>
            {myRequestsQuery.isLoading ? (
              <TableSkeleton rows={4} cols={3} />
            ) : myRequestsQuery.isError ? (
              <ErrorBanner error={myRequestsQuery.error} onRetry={() => myRequestsQuery.refetch()} />
            ) : (myRequestsQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon={<HelpCircle className="h-6 w-6" />}
                title="No requests submitted yet"
                description="Use the form to ask for help or request a new Course or Exam Series."
                action={<Button onClick={() => setTab('submit')}>Submit a Request</Button>}
              />
            ) : (
              <div className="space-y-3">
                {(myRequestsQuery.data ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">{item.referenceCode}</Badge>
                        <Badge variant="neutral">{requestTypeMeta[item.requestType]?.label ?? 'Support'}</Badge>
                        {statusBadge(item.status)}
                      </div>
                      <span className="text-xs text-slate-400">{formatDate(item.createdAt, true)}</span>
                    </div>
                    <h4 className="mt-2 break-words font-bold text-slate-900 dark:text-white">{item.subject}</h4>
                    {item.requestedItemTitle && (
                      <p className="mt-0.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        Requested: {item.requestedItemTitle}
                      </p>
                    )}
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{item.message}</p>
                    {item.adminNote && (
                      <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                        <strong>Team Response:</strong> {item.adminNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'inbox' && admin && (
        <Card>
          <CardHeader
            title="Support & Course / Series Requests Inbox"
            description="Review inquiries, update status, and send response notes."
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                placeholder="Search reference code, email, title..."
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
              />
              <Select
                placeholder="All Types"
                value={adminTypeFilter}
                onChange={(e) => setAdminTypeFilter(e.target.value)}
                options={Object.entries(requestTypeMeta).map(([v, m]) => ({ value: Number(v), label: m.label }))}
              />
              <Select
                placeholder="All Statuses"
                value={adminStatusFilter}
                onChange={(e) => setAdminStatusFilter(e.target.value)}
                options={[
                  { value: SupportRequestStatus.Open, label: 'Open' },
                  { value: SupportRequestStatus.InReview, label: 'In Review' },
                  { value: SupportRequestStatus.Resolved, label: 'Resolved' },
                  { value: SupportRequestStatus.Closed, label: 'Closed' },
                ]}
              />
            </div>

            {adminRequestsQuery.isLoading ? (
              <TableSkeleton rows={5} cols={4} />
            ) : adminRequestsQuery.isError ? (
              <ErrorBanner error={adminRequestsQuery.error} onRetry={() => adminRequestsQuery.refetch()} />
            ) : (adminRequestsQuery.data?.items ?? []).length === 0 ? (
              <EmptyState
                icon={<Inbox className="h-6 w-6" />}
                title="No support or content requests found"
                description="Incoming inquiries from students and visitors will appear here."
              />
            ) : (
              <div className="space-y-3">
                {adminRequestsQuery.data!.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">{item.referenceCode}</Badge>
                        <Badge variant="neutral">{requestTypeMeta[item.requestType]?.label ?? 'Support'}</Badge>
                        {statusBadge(item.status)}
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setReviewTarget(item);
                          setReviewStatus(item.status);
                          setReviewNote(item.adminNote ?? '');
                        }}
                      >
                        Update / Reply
                      </Button>
                    </div>
                    <h4 className="mt-2 break-words font-bold text-slate-900 dark:text-white">{item.subject}</h4>
                    <p className="break-words text-xs text-slate-500">
                      From {item.fullName} ({item.email})
                      {item.phone ? ` · ${item.phone}` : ''}
                      {item.userId ? ` · User ID: ${item.userId}` : ''} · {formatDate(item.createdAt, true)}
                    </p>
                    {item.requestedItemTitle && (
                      <p className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Requested Item: {item.requestedItemTitle}
                      </p>
                    )}
                    <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">{item.message}</p>
                    {item.adminNote && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                        <strong>Note:</strong> {item.adminNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Respond to ${reviewTarget?.referenceCode ?? ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button isLoading={updateStatusMutation.isPending} onClick={() => updateStatusMutation.mutate()}>
              Save Status
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Ticket Status"
            value={reviewStatus}
            onChange={(e) => setReviewStatus(Number(e.target.value) as SupportRequestStatus)}
            options={[
              { value: SupportRequestStatus.Open, label: 'Open' },
              { value: SupportRequestStatus.InReview, label: 'In Review' },
              { value: SupportRequestStatus.Resolved, label: 'Resolved' },
              { value: SupportRequestStatus.Closed, label: 'Closed' },
            ]}
          />
          <Textarea
            label="Admin Note / Reply"
            rows={4}
            placeholder="Share update or planned release timeline..."
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
