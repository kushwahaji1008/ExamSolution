import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart2,
  Hand,
  MonitorUp,
  Play,
  Plus,
  Radio,
  Send,
  Square,
  Users,
} from 'lucide-react';
import { videosApi } from '@/api/videos.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useSignalR } from '@/hooks/useSignalR';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatRelativeTime, isStaffRole } from '@/lib/utils';
import { UserRole } from '@/types/auth.types';
import { LiveClassStatus, MessageType, type ChatMessage, type Poll } from '@/types/video.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export function LiveClassRoomPage() {
  const { liveClassId = '' } = useParams<{ liveClassId: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionsText, setPollOptionsText] = useState('Yes\nNo');

  const liveClassQuery = useQuery({
    queryKey: queryKeys.videos.liveDetail(liveClassId),
    queryFn: () => videosApi.getLiveClass(liveClassId),
    enabled: Boolean(liveClassId),
  });

  useEffect(() => {
    if (!liveClassQuery.data) return;
    setMessages(liveClassQuery.data.chatMessages ?? []);
    setPolls(liveClassQuery.data.polls ?? []);
  }, [liveClassQuery.data]);

  const { connection, status: hubStatus } = useSignalR('/hubs/liveclass', Boolean(liveClassId));

  useEffect(() => {
    if (!connection || hubStatus !== 'connected') return;

    connection.invoke('JoinClass', liveClassId).catch(() => undefined);

    if (user?.role === UserRole.Student) {
      videosApi.joinLiveClass(liveClassId).catch(() => undefined);
    }

    const onNewMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    };
    const onHandRaised = (payload: { userName?: string }) => {
      toast.info('Hand Raised', `${payload.userName ?? 'A student'} raised their hand`);
    };
    const onNewPoll = (poll: Poll) => {
      setPolls((prev) => [...prev, poll]);
    };
    const onPollUpdated = (updated: Poll) => {
      if (!updated) return;
      setPolls((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    };
    const onScreenShare = (payload: { isSharing: boolean; userName?: string }) => {
      setIsScreenSharing(payload.isSharing);
      toast.info(payload.isSharing ? 'Screen sharing started' : 'Screen sharing stopped', payload.userName);
    };

    connection.on('NewMessage', onNewMessage);
    connection.on('HandRaised', onHandRaised);
    connection.on('NewPoll', onNewPoll);
    connection.on('PollUpdated', onPollUpdated);
    connection.on('ScreenShareUpdate', onScreenShare);

    return () => {
      connection.invoke('LeaveClass', liveClassId).catch(() => undefined);
      connection.off('NewMessage', onNewMessage);
      connection.off('HandRaised', onHandRaised);
      connection.off('NewPoll', onNewPoll);
      connection.off('PollUpdated', onPollUpdated);
      connection.off('ScreenShareUpdate', onScreenShare);
    };
  }, [connection, hubStatus, liveClassId, user?.role, toast]);

  const startMutation = useMutation({
    mutationFn: () => videosApi.startLiveClass(liveClassId),
    onSuccess: () => {
      toast.success('Class is now live');
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.liveDetail(liveClassId) });
    },
    onError: (err) => toast.error('Could not start class', extractApiError(err).message),
  });

  const endMutation = useMutation({
    mutationFn: () => videosApi.endLiveClass(liveClassId),
    onSuccess: () => {
      toast.success('Class ended');
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.liveDetail(liveClassId) });
    },
    onError: (err) => toast.error('Could not end class', extractApiError(err).message),
  });

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !connection) return;
    try {
      await connection.invoke('SendMessage', liveClassId, chatInput.trim());
      setChatInput('');
    } catch {
      toast.error('Failed to send message');
    }
  };

  const raiseHand = async () => {
    if (!connection) return;
    await connection.invoke('RaiseHand', liveClassId).catch(() => toast.error('Failed to raise hand'));
  };

  const toggleScreenShare = async () => {
    if (!connection) return;
    const next = !isScreenSharing;
    await connection.invoke('ShareScreen', liveClassId, next).catch(() => undefined);
  };

  const createPoll = async () => {
    if (!connection || !pollQuestion.trim()) return;
    const opts = pollOptionsText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => ({ id: crypto.randomUUID(), text, votes: 0, votedBy: [] }));
    if (opts.length < 2) {
      toast.error('Provide at least 2 poll options');
      return;
    }
    const newPoll: Poll = {
      id: crypto.randomUUID(),
      question: pollQuestion.trim(),
      options: opts,
      createdAt: new Date().toISOString(),
      isActive: true,
    };
    try {
      await connection.invoke('CreatePoll', liveClassId, newPoll);
      setPollOpen(false);
      setPollQuestion('');
    } catch {
      toast.error('Failed to create poll');
    }
  };

  const votePoll = async (pollId: string, optionId: string) => {
    if (!connection) return;
    await connection.invoke('VotePoll', liveClassId, pollId, optionId).catch(() => undefined);
  };

  if (liveClassQuery.isLoading) return <Skeleton className="h-[460px] w-full" />;
  const lc = liveClassQuery.data;
  if (!lc) return <EmptyState title="Live class not found" description="Check the live class ID." />;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Live Classes', to: '/live-classes' }, { label: lc.lessonId }]}
        title={`Live Classroom · ${lc.lessonId}`}
        description={`Instructor: ${lc.instructorName} · SignalR: ${hubStatus}`}
        actions={
          <>
            <Badge variant={lc.status === LiveClassStatus.Live ? 'danger' : 'primary'}>
              {LiveClassStatus[lc.status]}
            </Badge>
            <Button variant="outline" size="sm" onClick={raiseHand} leftIcon={<Hand className="h-4 w-4" />}>
              Raise Hand
            </Button>
            {staff && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleScreenShare}
                  leftIcon={<MonitorUp className="h-4 w-4" />}
                >
                  {isScreenSharing ? 'Stop Share' : 'Share Screen'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPollOpen(true)}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  New Poll
                </Button>
                {lc.status !== LiveClassStatus.Live ? (
                  <Button size="sm" variant="success" onClick={() => startMutation.mutate()} leftIcon={<Play className="h-4 w-4" />}>
                    Start
                  </Button>
                ) : (
                  <Button size="sm" variant="danger" onClick={() => endMutation.mutate()} leftIcon={<Square className="h-4 w-4" />}>
                    End Class
                  </Button>
                )}
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Stage & Live Polls */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardBody className="flex aspect-video flex-col items-center justify-center rounded-2xl bg-slate-950 p-6 text-center text-white">
              <Radio className={lc.status === LiveClassStatus.Live ? 'h-10 w-10 animate-pulse text-rose-500' : 'h-10 w-10 text-slate-400'} />
              <h2 className="mt-3 text-lg font-bold">
                {lc.status === LiveClassStatus.Live
                  ? isScreenSharing
                    ? 'Instructor Screen Sharing Active'
                    : 'Live Interactive Session in Progress'
                  : `Session Status: ${LiveClassStatus[lc.status]}`}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Connected via SignalR LiveClassHub · {lc.attendeeIds.length} registered attendees
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Interactive Polls" action={<BarChart2 className="h-4 w-4 text-slate-400" />} />
            <CardBody className="space-y-4">
              {polls.length === 0 ? (
                <p className="text-xs text-slate-500">No active polls yet.</p>
              ) : (
                polls.map((poll) => {
                  const totalVotes = poll.options.reduce((s, o) => s + o.votes, 0);
                  return (
                    <div key={poll.id} className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="text-sm font-bold">{poll.question}</p>
                      <div className="space-y-2">
                        {poll.options.map((opt) => {
                          const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                          const voted = user?.userId ? opt.votedBy.includes(user.userId) : false;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => votePoll(poll.id, opt.id)}
                              className="relative w-full cursor-pointer overflow-hidden rounded-xl border border-slate-200 px-3 py-2 text-left text-xs dark:border-slate-700"
                            >
                              <div
                                className="absolute inset-y-0 left-0 bg-indigo-500/15 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                              <div className="relative flex flex-wrap items-center justify-between gap-2 font-medium">
                                <span>
                                  {opt.text} {voted && '(Your vote)'}
                                </span>
                                <span>
                                  {opt.votes} ({pct}%)
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </CardBody>
          </Card>
        </div>

        {/* Real-time Chat */}
        <Card className="flex h-[420px] flex-col sm:h-[500px] lg:h-[540px]">
          <CardHeader
            title="Live Chat"
            action={
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Users className="h-3.5 w-3.5" />
                {lc.attendeeIds.length}
              </span>
            }
          />
          <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-slate-400">No messages yet. Say hello!</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.type === MessageType.RaisedHand
                      ? 'rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                      : 'rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/70'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">{m.senderName}</span>
                    <span className="text-[10px] text-slate-400">{formatRelativeTime(m.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">{m.message}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={sendMessage} className="flex gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
            <Input
              placeholder="Send a chat message..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <Button type="submit" size="sm" className="h-10 shrink-0" aria-label="Send chat message" disabled={!chatInput.trim() || hubStatus !== 'connected'}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </div>

      <Modal
        open={pollOpen}
        onClose={() => setPollOpen(false)}
        title="Launch Live Poll"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPollOpen(false)}>
              Cancel
            </Button>
            <Button onClick={createPoll}>Broadcast Poll</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Poll Question"
            placeholder="Did you understand this concept?"
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
          />
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Options (one per line)
            </label>
            <textarea
              rows={4}
              value={pollOptionsText}
              onChange={(e) => setPollOptionsText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
