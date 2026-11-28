import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  CheckCircle2,
  Lock,
  MessageSquare,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Star,
  StickyNote,
  Upload,
} from 'lucide-react';
import { storageApi } from '@/api/storage.api';
import { videosApi } from '@/api/videos.api';
import { ProtectedVideoPlayer } from '@/components/media/ProtectedMediaViewer';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatDurationSeconds, formatRelativeTime, isStaffRole } from '@/lib/utils';
import { UserRole } from '@/types/auth.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export function VideoCoursePlayerPage() {
  const { courseId = '' } = useParams<{ courseId: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const staff = isStaffRole(user?.role);
  const isStudent = user?.role === UserRole.Student;

  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [noteContent, setNoteContent] = useState('');
  const [commentText, setCommentText] = useState('');
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [reviewText, setReviewText] = useState('');

  // Teacher Chapter/Lesson Creation
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [chapterTitle, setChapterTitle] = useState('');
  const [lessonModalChapterId, setLessonModalChapterId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonDuration, setLessonDuration] = useState(300);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoUploadPct, setVideoUploadPct] = useState(0);

  const courseQuery = useQuery({
    queryKey: queryKeys.videos.course(courseId),
    queryFn: () => videosApi.getCourse(courseId),
    enabled: Boolean(courseId),
  });

  const chaptersQuery = useQuery({
    queryKey: queryKeys.videos.chapters(courseId),
    queryFn: () => videosApi.getChapters(courseId),
    enabled: Boolean(courseId),
  });

  const progressQuery = useQuery({
    queryKey: queryKeys.videos.courseProgress(courseId),
    queryFn: () => videosApi.getCourseProgress(courseId),
    enabled: Boolean(courseId) && isStudent,
    retry: false,
  });

  const lessonQuery = useQuery({
    queryKey: queryKeys.videos.lesson(activeLessonId),
    queryFn: () => videosApi.getLesson(activeLessonId),
    enabled: Boolean(activeLessonId),
    retry: false,
  });

  const mediaAccessQuery = useQuery({
    queryKey: ['videos', 'lesson-media', activeLessonId],
    queryFn: () => videosApi.getLessonMediaAccess(activeLessonId),
    enabled: Boolean(activeLessonId) && lessonQuery.isSuccess,
    retry: false,
  });

  const handleUploadLessonVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setVideoUploadPct(0);
    try {
      const res = await storageApi.uploadCourseVideo(file, setVideoUploadPct);
      setLessonVideoUrl(res.url);
      toast.success('Video uploaded', res.message);
    } catch (err) {
      toast.error('Video upload failed', extractApiError(err).message);
    } finally {
      setUploadingVideo(false);
      setVideoUploadPct(0);
      e.target.value = '';
    }
  };

  const commentsQuery = useQuery({
    queryKey: queryKeys.videos.comments(activeLessonId),
    queryFn: () => videosApi.getComments(activeLessonId),
    enabled: Boolean(activeLessonId),
  });

  const enrollMutation = useMutation({
    mutationFn: () => videosApi.enrollCourse(courseId),
    onSuccess: () => {
      toast.success('Enrolled in video course');
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.courseProgress(courseId) });
      queryClient.invalidateQueries({ queryKey: ['videos', 'lesson'] });
      queryClient.invalidateQueries({ queryKey: ['videos', 'lesson-media'] });
    },
    onError: (err) => toast.error('Enroll failed', extractApiError(err).message),
  });

  const createChapterMutation = useMutation({
    mutationFn: () =>
      videosApi.createChapter(courseId, {
        courseId,
        title: chapterTitle,
        orderIndex: (chaptersQuery.data?.length ?? 0),
      }),
    onSuccess: () => {
      toast.success('Chapter added');
      setChapterTitle('');
      setChapterModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.chapters(courseId) });
    },
    onError: (err) => toast.error('Failed', extractApiError(err).message),
  });

  const createLessonMutation = useMutation({
    mutationFn: () =>
      videosApi.createLesson({
        chapterId: lessonModalChapterId!,
        title: lessonTitle,
        videoUrl: lessonVideoUrl,
        durationSeconds: Number(lessonDuration),
      }),
    onSuccess: (res) => {
      toast.success('Lesson created');
      setLessonTitle('');
      setLessonVideoUrl('');
      setLessonModalChapterId(null);
      setActiveLessonId(res.lesson.id);
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.chapters(courseId) });
    },
    onError: (err) => toast.error('Failed', extractApiError(err).message),
  });

  const saveProgress = async (watchedSeconds: number, totalSeconds: number) => {
    if (!isStudent || !activeLessonId) return;
    try {
      await videosApi.updateProgress(activeLessonId, {
        courseId,
        watchedSeconds: Math.floor(watchedSeconds),
        totalSeconds: Math.max(1, Math.floor(totalSeconds)),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.courseProgress(courseId) });
    } catch {
      // silent progress sync failure
    }
  };

  const addNoteMutation = useMutation({
    mutationFn: () =>
      videosApi.addNote(activeLessonId, {
        courseId,
        timestamp: Math.floor(videoRef.current?.currentTime ?? 0),
        content: noteContent,
      }),
    onSuccess: () => {
      toast.success('Note saved');
      setNoteContent('');
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.courseProgress(courseId) });
    },
    onError: (err) => toast.error('Note failed', extractApiError(err).message),
  });

  const addBookmarkMutation = useMutation({
    mutationFn: () =>
      videosApi.addBookmark(activeLessonId, {
        courseId,
        timestamp: Math.floor(videoRef.current?.currentTime ?? 0),
      }),
    onSuccess: () => {
      toast.success('Bookmark added');
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.courseProgress(courseId) });
    },
    onError: (err) => toast.error('Bookmark failed', extractApiError(err).message),
  });

  const addCommentMutation = useMutation({
    mutationFn: () =>
      videosApi.addComment(activeLessonId, {
        content: commentText,
        timestamp: Math.floor(videoRef.current?.currentTime ?? 0),
      }),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.comments(activeLessonId) });
    },
    onError: (err) => toast.error('Comment failed', extractApiError(err).message),
  });

  const rateMutation = useMutation({
    mutationFn: () => videosApi.rateCourse(courseId, ratingVal, reviewText),
    onSuccess: () => {
      toast.success('Thank you for rating!');
      setRatingModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.course(courseId) });
    },
    onError: (err) => toast.error('Rating failed', extractApiError(err).message),
  });

  if (courseQuery.isLoading) return <Skeleton className="h-96 w-full" />;
  const course = courseQuery.data;
  if (!course) return <EmptyState title="Course not found" description="Video course does not exist." />;

  const chapters = chaptersQuery.data ?? [];
  const lesson = lessonQuery.data;
  const lessonProg = activeLessonId ? progressQuery.data?.lessonProgress?.[activeLessonId] : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Video Classes', to: '/video-classes' }, { label: course.title }]}
        title={course.title}
        description={course.description}
        actions={
          <>
            {isStudent && !progressQuery.data && (
              <Button onClick={() => enrollMutation.mutate()} isLoading={enrollMutation.isPending}>
                Enroll in Course
              </Button>
            )}
            {isStudent && progressQuery.data && (
              <Button
                variant="outline"
                onClick={() => setRatingModalOpen(true)}
                leftIcon={<Star className="h-4 w-4 text-amber-500" />}
              >
                Rate Course
              </Button>
            )}
            {staff && (
              <Button onClick={() => setChapterModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Add Chapter
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Video Player & Notes/Comments */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardBody className="space-y-4">
              {!activeLessonId ? (
                <EmptyState
                  icon={<Play className="h-6 w-6" />}
                  title="Select a lesson from the chapters list"
                  description="Choose any lesson on the right to start watching and taking notes."
                />
              ) : lessonQuery.isLoading ? (
                <Skeleton className="aspect-video w-full" />
              ) : lessonQuery.isError ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Enrollment Required to Stream Lesson
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {extractApiError(lessonQuery.error).message}
                    </p>
                  </div>
                  {isStudent && !progressQuery.data && (
                    <Button
                      size="sm"
                      onClick={() => enrollMutation.mutate()}
                      isLoading={enrollMutation.isPending}
                    >
                      Enroll in Course Now
                    </Button>
                  )}
                </div>
              ) : lesson ? (
                <>
                  <div className="overflow-hidden rounded-xl bg-slate-950">
                    {mediaAccessQuery.data ? (
                      <ProtectedVideoPlayer
                        videoRef={videoRef}
                        streamUrl={mediaAccessQuery.data.streamUrl}
                        title={lesson.title}
                        watermarkText={mediaAccessQuery.data.watermarkText}
                        onEnded={(dur) => saveProgress(dur || lesson.durationSeconds, dur || lesson.durationSeconds)}
                      />
                    ) : mediaAccessQuery.isLoading ? (
                      <Skeleton className="aspect-video w-full" />
                    ) : lesson.videoUrl ? (
                      <ProtectedVideoPlayer
                        videoRef={videoRef}
                        streamUrl={lesson.videoUrl}
                        title={lesson.title}
                        watermarkText={user ? `${user.email} · ID:${user.userId}` : undefined}
                        onEnded={(dur) => saveProgress(dur || lesson.durationSeconds, dur || lesson.durationSeconds)}
                      />
                    ) : (
                      <div className="flex aspect-video items-center justify-center text-sm text-slate-400">
                        No video URL attached to this lesson (Lesson ID: {lesson.id})
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Protected platform playback — direct downloading and external hotlinking are disabled.</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{lesson.title}</h2>
                      <p className="text-xs text-slate-500">
                        {lesson.viewCount} views · {formatDurationSeconds(lesson.durationSeconds)}
                      </p>
                    </div>
                    {isStudent && (
                      <div className="flex gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => addBookmarkMutation.mutate()}
                          leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                        >
                          Bookmark
                        </Button>
                        <Button
                          size="xs"
                          variant="success"
                          onClick={() =>
                            saveProgress(
                              lesson.durationSeconds || 100,
                              lesson.durationSeconds || 100,
                            )
                          }
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        >
                          Mark Complete
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </CardBody>
          </Card>

          {activeLessonId && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {isStudent && (
                <Card>
                  <CardHeader title="Timestamped Notes" action={<StickyNote className="h-4 w-4 text-slate-400" />} />
                  <CardBody className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add a note at current time..."
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                      />
                      <Button
                        size="sm"
                        disabled={!noteContent.trim()}
                        isLoading={addNoteMutation.isPending}
                        onClick={() => addNoteMutation.mutate()}
                      >
                        Save
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {(lessonProg?.notes ?? []).map((note) => (
                        <div key={note.id} className="rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                          <Badge variant="info">{formatDurationSeconds(note.timestamp)}</Badge>
                          <p className="mt-1 text-slate-700 dark:text-slate-200">{note.content}</p>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              )}

              <Card className={isStudent ? '' : 'md:col-span-2'}>
                <CardHeader title="Lesson Discussion" action={<MessageSquare className="h-4 w-4 text-slate-400" />} />
                <CardBody className="space-y-3">
                  {isStudent && (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Ask a question or comment..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                      />
                      <Button
                        size="sm"
                        disabled={!commentText.trim()}
                        isLoading={addCommentMutation.isPending}
                        onClick={() => addCommentMutation.mutate()}
                      >
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                  <div className="max-h-60 space-y-2.5 overflow-y-auto">
                    {(commentsQuery.data ?? []).map((c) => (
                      <div key={c.id} className="rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900 dark:text-white">{c.studentName}</span>
                          <span className="text-slate-400">{formatRelativeTime(c.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-slate-600 dark:text-slate-300">{c.content}</p>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </div>
          )}
        </div>

        {/* Chapters Sidebar */}
        <Card className="h-fit">
          <CardHeader
            title="Chapters & Lessons"
            description={
              progressQuery.data
                ? `${Math.round(progressQuery.data.completionPercentage)}% completed`
                : `${chapters.length} chapters`
            }
          />
          <CardBody className="space-y-4">
            {chapters.length === 0 ? (
              <p className="text-xs text-slate-500">No chapters created yet.</p>
            ) : (
              chapters.map((ch, idx) => (
                <div key={ch.id} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {ch.title}
                    </p>
                    {staff && (
                      <Button size="xs" variant="outline" onClick={() => setLessonModalChapterId(ch.id)}>
                        + Lesson
                      </Button>
                    )}
                  </div>
                  <div className="space-y-1">
                    {ch.lessonIds.length === 0 ? (
                      <p className="text-xs text-slate-400">No lessons</p>
                    ) : (
                      ch.lessonIds.map((lId, lIdx) => (
                        <button
                          key={lId}
                          type="button"
                          onClick={() => setActiveLessonId(lId)}
                          className={
                            activeLessonId === lId
                              ? 'flex w-full cursor-pointer items-center justify-between rounded-lg bg-indigo-50 px-2.5 py-2 text-left text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                          }
                        >
                          <span className="truncate">
                            Lesson {lIdx + 1} ({lId.slice(0, 6)})
                          </span>
                          <Play className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      {/* Add Chapter Modal */}
      <Modal
        open={chapterModalOpen}
        onClose={() => setChapterModalOpen(false)}
        title="Add Chapter"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setChapterModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!chapterTitle.trim()}
              isLoading={createChapterMutation.isPending}
              onClick={() => createChapterMutation.mutate()}
            >
              Add Chapter
            </Button>
          </>
        }
      >
        <Input
          label="Chapter Title"
          value={chapterTitle}
          onChange={(e) => setChapterTitle(e.target.value)}
        />
      </Modal>

      {/* Add Lesson Modal */}
      <Modal
        open={Boolean(lessonModalChapterId)}
        onClose={() => setLessonModalChapterId(null)}
        title="Add Video Lesson"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setLessonModalChapterId(null)}>
              Cancel
            </Button>
            <Button
              disabled={!lessonTitle.trim()}
              isLoading={createLessonMutation.isPending}
              onClick={() => createLessonMutation.mutate()}
            >
              Create Lesson
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Lesson Title" value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} />
          <Input
            label="Video URL (or upload MP4/WebM below)"
            placeholder="Upload protected video below or paste URL..."
            value={lessonVideoUrl}
            onChange={(e) => setLessonVideoUrl(e.target.value)}
          />
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 p-3 text-xs hover:border-indigo-400 dark:border-slate-700">
            <span className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
              <Upload className="h-4 w-4 text-indigo-600" />
              {uploadingVideo
                ? `Uploading video... ${videoUploadPct}%`
                : 'Upload Protected Video (.mp4, .webm, .mov, max 200MB)'}
            </span>
            <input
              type="file"
              accept=".mp4,.webm,.mov,.m4v,video/mp4,video/webm,video/quicktime"
              onChange={handleUploadLessonVideo}
              disabled={uploadingVideo}
              className="sr-only"
            />
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Choose Video
            </span>
          </label>
          <Input
            label="Duration (Seconds)"
            type="number"
            min={1}
            value={lessonDuration}
            onChange={(e) => setLessonDuration(Number(e.target.value))}
          />
        </div>
      </Modal>

      {/* Rate Course Modal */}
      <Modal
        open={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        title="Rate This Course"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRatingModalOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={rateMutation.isPending} onClick={() => rateMutation.mutate()}>
              Submit Rating
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRatingVal(star)}
                className="cursor-pointer p-1"
              >
                <Star
                  className={
                    star <= ratingVal ? 'h-6 w-6 fill-amber-400 text-amber-400' : 'h-6 w-6 text-slate-300'
                  }
                />
              </button>
            ))}
          </div>
          <Textarea
            label="Review (Optional)"
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
