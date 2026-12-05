import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, PlaySquare, Plus, Search, Star, Users } from 'lucide-react';
import { videosApi } from '@/api/videos.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, isStaffRole } from '@/lib/utils';
import {
  VideoCourseCategory,
  VideoCourseLevel,
  VideoCourseStatus,
} from '@/types/video.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';
import { ThumbnailField } from '@/components/ui/ThumbnailField';

export function VideoCoursesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [category, setCategory] = useState<VideoCourseCategory>(VideoCourseCategory.Programming);
  const [level, setLevel] = useState<VideoCourseLevel>(VideoCourseLevel.Beginner);

  const coursesQuery = useQuery({
    queryKey: debouncedSearch.trim()
      ? ['videos', 'search', debouncedSearch]
      : queryKeys.videos.courses(undefined, categoryFilter !== '' ? Number(categoryFilter) : undefined),
    queryFn: () =>
      debouncedSearch.trim()
        ? videosApi.searchCourses(debouncedSearch.trim())
        : videosApi.getCourses(undefined, categoryFilter !== '' ? Number(categoryFilter) : undefined),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      videosApi.createCourse({
        title,
        description,
        thumbnailUrl: thumbnailUrl.trim() || undefined,
        category,
        level,
        isFree: true,
      }),
    onSuccess: () => {
      toast.success('Video course created');
      setTitle('');
      setDescription('');
      setThumbnailUrl('');
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ['videos'] });
    },
    onError: (err) => toast.error('Creation failed', extractApiError(err).message),
  });

  const publishMutation = useMutation({
    mutationFn: (courseId: string) => videosApi.publishCourse(courseId),
    onSuccess: () => {
      toast.success('Video course published');
      queryClient.invalidateQueries({ queryKey: ['videos'] });
    },
    onError: (err) => toast.error('Publish failed', extractApiError(err).message),
  });

  const list = coursesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Video Classes"
        description="Watch recorded video lessons, track completion progress, take timestamped notes, and discuss."
        actions={
          staff && (
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New Video Course
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-xl">
        <Input
          placeholder="Search video courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          leftIcon={<Search className="h-4 w-4" />}
        />
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          placeholder="All Categories"
          options={Object.entries(VideoCourseCategory)
            .filter(([, val]) => typeof val === 'number')
            .map(([label, val]) => ({ label, value: val as number }))}
        />
      </div>

      {coursesQuery.isError && (
        <ErrorBanner error={coursesQuery.error} onRetry={() => coursesQuery.refetch()} />
      )}

      {coursesQuery.isLoading ? (
        <CardGridSkeleton count={6} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<PlaySquare className="h-6 w-6" />}
          title="No video courses found"
          description="Create a video course or adjust your search filter."
          action={
            staff && (
              <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Create Video Course
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((vc) => (
            <Card key={vc.id} className="flex flex-col justify-between overflow-hidden">
              <div className="h-36 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <ThumbnailImage src={vc.thumbnailUrl} alt={vc.title} kind="video" />
              </div>
              <CardBody className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{VideoCourseCategory[vc.category]}</Badge>
                    <Badge variant={vc.status === VideoCourseStatus.Published ? 'success' : 'warning'}>
                      {VideoCourseStatus[vc.status]}
                    </Badge>
                  </div>
                  <Link to={`/video-classes/${vc.id}`} className="mt-3 block">
                    <h3 className="text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400">
                      {vc.title}
                    </h3>
                  </Link>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {vc.description || 'Structured chapters and video lessons.'}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">By {vc.instructorName || 'Instructor'}</p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {vc.totalStudentsEnrolled}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-500" />
                      {vc.averageRating.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {staff && vc.status !== VideoCourseStatus.Published && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => publishMutation.mutate(vc.id)}
                        leftIcon={<Globe className="h-3.5 w-3.5" />}
                      >
                        Publish
                      </Button>
                    )}
                    <Link to={`/video-classes/${vc.id}`}>
                      <Button size="sm">Open Player</Button>
                    </Link>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Video Course"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!title.trim()}
              isLoading={createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Create Course
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
          <ThumbnailField
            label="Video Course Thumbnail (Optional — uses default image if omitted)"
            kind="video"
            value={thumbnailUrl}
            onChange={setThumbnailUrl}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(Number(e.target.value) as VideoCourseCategory)}
              options={Object.entries(VideoCourseCategory)
                .filter(([, val]) => typeof val === 'number')
                .map(([label, val]) => ({ label, value: val as number }))}
            />
            <Select
              label="Level"
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) as VideoCourseLevel)}
              options={[
                { label: 'Beginner', value: VideoCourseLevel.Beginner },
                { label: 'Intermediate', value: VideoCourseLevel.Intermediate },
                { label: 'Advanced', value: VideoCourseLevel.Advanced },
                { label: 'Expert', value: VideoCourseLevel.Expert },
              ]}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
