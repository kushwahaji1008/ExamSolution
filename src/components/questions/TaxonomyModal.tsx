import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, FolderTree, Layers, Plus, Trash2 } from 'lucide-react';
import { questionsApi } from '@/api/questions.api';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { cn, extractApiError } from '@/lib/utils';
import type { Category, Subject, Topic } from '@/types/question.types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';

export type TaxonomyTab = 'categories' | 'subjects' | 'topics';

interface TaxonomyModalProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  subjects: Subject[];
  topics: Topic[];
  initialTab?: TaxonomyTab;
  initialCategoryId?: string;
  initialSubjectId?: string;
  onCategoryCreated?: (category: Category) => void;
  onSubjectCreated?: (subject: Subject) => void;
  onTopicCreated?: (topic: Topic) => void;
}

export function TaxonomyModal({
  open,
  onClose,
  categories,
  subjects,
  topics,
  initialTab = 'categories',
  initialCategoryId = '',
  initialSubjectId = '',
  onCategoryCreated,
  onSubjectCreated,
  onTopicCreated,
}: TaxonomyModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TaxonomyTab>(initialTab);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Subject form state
  const [subCategoryId, setSubCategoryId] = useState(initialCategoryId);
  const [subName, setSubName] = useState('');

  // Topic form state
  const [topicCategoryFilter, setTopicCategoryFilter] = useState(initialCategoryId);
  const [topicSubjectId, setTopicSubjectId] = useState(initialSubjectId);
  const [topicName, setTopicName] = useState('');

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setSubCategoryId(initialCategoryId || '');
    setTopicCategoryFilter(initialCategoryId || '');
    setTopicSubjectId(initialSubjectId || '');
  }, [open, initialTab, initialCategoryId, initialSubjectId]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const subjectCountByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    subjects.forEach((s) => {
      if (s.categoryId) counts.set(s.categoryId, (counts.get(s.categoryId) ?? 0) + 1);
    });
    return counts;
  }, [subjects]);

  const topicCountBySubject = useMemo(() => {
    const counts = new Map<string, number>();
    topics.forEach((t) => {
      if (t.subjectId) counts.set(t.subjectId, (counts.get(t.subjectId) ?? 0) + 1);
    });
    return counts;
  }, [topics]);

  const filteredSubjectsForTopic = useMemo(() => {
    if (!topicCategoryFilter) return subjects;
    return subjects.filter((s) => s.categoryId === topicCategoryFilter || !s.categoryId);
  }, [subjects, topicCategoryFilter]);

  const invalidateTaxonomy = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.questions.categories });
    queryClient.invalidateQueries({ queryKey: ['questions', 'subjects'] });
    queryClient.invalidateQueries({ queryKey: ['questions', 'topics'] });
    queryClient.invalidateQueries({ queryKey: ['questions'] });
  };

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      questionsApi.createCategory({ name: catName.trim(), description: catDesc.trim() || undefined }),
    onSuccess: (res) => {
      toast.success('Category created', res.category.name);
      setCatName('');
      setCatDesc('');
      invalidateTaxonomy();
      onCategoryCreated?.(res.category);
    },
    onError: (err) => toast.error('Failed to create category', extractApiError(err).message),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => questionsApi.deleteCategory(id),
    onSuccess: () => {
      toast.success('Category deleted');
      invalidateTaxonomy();
    },
    onError: (err) => toast.error('Failed to delete category', extractApiError(err).message),
  });

  const createSubjectMutation = useMutation({
    mutationFn: () =>
      questionsApi.createSubject({ name: subName.trim(), categoryId: subCategoryId }),
    onSuccess: (res) => {
      toast.success('Subject created', res.subject.name);
      setSubName('');
      invalidateTaxonomy();
      onSubjectCreated?.(res.subject);
    },
    onError: (err) => toast.error('Failed to create subject', extractApiError(err).message),
  });

  const deleteSubjectMutation = useMutation({
    mutationFn: (id: string) => questionsApi.deleteSubject(id),
    onSuccess: () => {
      toast.success('Subject deleted');
      invalidateTaxonomy();
    },
    onError: (err) => toast.error('Failed to delete subject', extractApiError(err).message),
  });

  const createTopicMutation = useMutation({
    mutationFn: () =>
      questionsApi.createTopic({ name: topicName.trim(), subjectId: topicSubjectId }),
    onSuccess: (res) => {
      toast.success('Topic created', res.topic.name);
      setTopicName('');
      invalidateTaxonomy();
      onTopicCreated?.(res.topic);
    },
    onError: (err) => toast.error('Failed to create topic', extractApiError(err).message),
  });

  const deleteTopicMutation = useMutation({
    mutationFn: (id: string) => questionsApi.deleteTopic(id),
    onSuccess: () => {
      toast.success('Topic deleted');
      invalidateTaxonomy();
    },
    onError: (err) => toast.error('Failed to delete topic', extractApiError(err).message),
  });

  const tabs: Array<{ key: TaxonomyTab; label: string; count: number; icon: typeof Layers }> = [
    { key: 'categories', label: 'Categories', count: categories.length, icon: Layers },
    { key: 'subjects', label: 'Subjects', count: subjects.length, icon: BookOpen },
    { key: 'topics', label: 'Topics', count: topics.length, icon: FolderTree },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Question Taxonomy (Category · Subject · Topic)"
      description="Organize your Question Bank hierarchy cleanly: Categories contain Subjects, and Subjects contain Topics."
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Tab Bar */}
        <div className="flex gap-1.5 overflow-x-auto rounded-xl bg-slate-100 p-1 sm:grid sm:grid-cols-3 sm:gap-2 dark:bg-slate-800/80">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
                  active
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Categories Tab */}
        {tab === 'categories' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Add New Category
              </p>
              <Input
                label="Category Name"
                placeholder="e.g. Computer Science, Mathematics, Physics"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
              <Textarea
                label="Description (Optional)"
                rows={2}
                placeholder="Optional category summary..."
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={!catName.trim()}
                  isLoading={createCategoryMutation.isPending}
                  onClick={() => createCategoryMutation.mutate()}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Create Category
                </Button>
              </div>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto">
              {categories.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No categories yet. Create your first category above.
                </p>
              ) : (
                categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {cat.name}
                      </p>
                      {cat.description && (
                        <p className="truncate text-xs text-slate-500">{cat.description}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="neutral">
                        {subjectCountByCategory.get(cat.id) ?? 0} subjects
                      </Badge>
                      <Button
                        size="xs"
                        variant="ghost"
                        aria-label={`Delete ${cat.name}`}
                        disabled={deleteCategoryMutation.isPending}
                        onClick={() => deleteCategoryMutation.mutate(cat.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Subjects Tab */}
        {tab === 'subjects' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Add New Subject
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Category"
                  placeholder="Select Category (Optional)"
                  value={subCategoryId}
                  onChange={(e) => setSubCategoryId(e.target.value)}
                  options={categories.map((c) => ({ label: c.name, value: c.id }))}
                />
                <Input
                  label="Subject Name"
                  placeholder="e.g. Data Structures, Mechanics"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={!subName.trim()}
                  isLoading={createSubjectMutation.isPending}
                  onClick={() => createSubjectMutation.mutate()}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Create Subject
                </Button>
              </div>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto">
              {subjects.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No subjects yet. Create a subject and link it to a category above.
                </p>
              ) : (
                subjects
                  .filter((s) => !subCategoryId || s.categoryId === subCategoryId)
                  .map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {sub.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Category: {categoryNameMap.get(sub.categoryId) ?? 'General'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="neutral">
                          {topicCountBySubject.get(sub.id) ?? 0} topics
                        </Badge>
                        <Button
                          size="xs"
                          variant="ghost"
                          aria-label={`Delete ${sub.name}`}
                          disabled={deleteSubjectMutation.isPending}
                          onClick={() => deleteSubjectMutation.mutate(sub.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* Topics Tab */}
        {tab === 'topics' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Add New Topic
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Select
                  label="Category Filter"
                  placeholder="All Categories"
                  value={topicCategoryFilter}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setTopicCategoryFilter(nextCat);
                    const curSub = subjectMap.get(topicSubjectId);
                    if (nextCat && curSub && curSub.categoryId !== nextCat) {
                      setTopicSubjectId('');
                    }
                  }}
                  options={categories.map((c) => ({ label: c.name, value: c.id }))}
                />
                <Select
                  label="Subject"
                  placeholder="Select Subject"
                  value={topicSubjectId}
                  onChange={(e) => setTopicSubjectId(e.target.value)}
                  options={filteredSubjectsForTopic.map((s) => ({
                    label: s.name,
                    value: s.id,
                  }))}
                />
                <Input
                  label="Topic Name"
                  placeholder="e.g. Binary Trees, Optics"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={!topicName.trim()}
                  isLoading={createTopicMutation.isPending}
                  onClick={() => createTopicMutation.mutate()}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Create Topic
                </Button>
              </div>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto">
              {topics.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No topics yet. Choose a subject and create a topic above.
                </p>
              ) : (
                topics
                  .filter((t) => {
                    if (topicSubjectId && t.subjectId !== topicSubjectId) return false;
                    if (topicCategoryFilter) {
                      const sub = subjectMap.get(t.subjectId);
                      if (!sub || sub.categoryId !== topicCategoryFilter) return false;
                    }
                    return true;
                  })
                  .map((top) => {
                    const parentSub = subjectMap.get(top.subjectId);
                    const parentCat = parentSub ? categoryNameMap.get(parentSub.categoryId) : undefined;
                    return (
                      <div
                        key={top.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                            {top.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {parentCat ? `${parentCat} · ` : ''}
                            Subject: {parentSub?.name ?? 'General'}
                          </p>
                        </div>
                        <Button
                          size="xs"
                          variant="ghost"
                          aria-label={`Delete ${top.name}`}
                          disabled={deleteTopicMutation.isPending}
                          onClick={() => deleteTopicMutation.mutate(top.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
