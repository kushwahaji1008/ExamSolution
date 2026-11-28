import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { questionsApi } from '@/api/questions.api';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { cn, downloadBlob, extractApiError } from '@/lib/utils';
import {
  QuestionStatus,
  type BulkQuestionImportResult,
  type Category,
  type Subject,
  type Topic,
} from '@/types/question.types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';

interface CsvBulkImportModalProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  subjects: Subject[];
  topics: Topic[];
  defaultCategoryId?: string;
  defaultSubjectId?: string;
  defaultTopicId?: string;
}

const MAX_CSV_BYTES = 10 * 1024 * 1024; // 10 MB

interface ParsedCsvPreview {
  headers: string[];
  rows: string[][];
  totalDataRows: number;
  parseError?: string;
}

function parseCsvPreview(text: string, maxPreviewRows = 5): ParsedCsvPreview {
  const cleaned = text.replace(/^\uFEFF/, '');
  if (!cleaned.trim()) {
    return { headers: [], rows: [], totalDataRows: 0, parseError: 'The selected CSV file is empty.' };
  }

  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStarted = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      fieldStarted = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      fieldStarted = false;
      if (row.some((c) => c.trim().length > 0)) {
        records.push(row);
      }
      row = [];
    } else {
      field += ch;
      fieldStarted = true;
    }
  }

  if (inQuotes) {
    return {
      headers: [],
      rows: [],
      totalDataRows: 0,
      parseError: 'Malformed CSV: unterminated quoted value detected.',
    };
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim().length > 0)) {
      records.push(row);
    }
  }

  if (records.length === 0) {
    return { headers: [], rows: [], totalDataRows: 0, parseError: 'No non-empty CSV rows found.' };
  }

  const first = records[0];
  const looksLikeHeader = first.some((cell) => {
    const norm = cell.toLowerCase().replace(/[^a-z0-9]/g, '');
    return [
      'questiontext',
      'question',
      'type',
      'optiona',
      'option1',
      'correctanswer',
      'correctoptions',
      'marks',
      'difficulty',
      'difficultyid',
      'category',
      'subject',
      'topic',
    ].includes(norm);
  });

  if (looksLikeHeader) {
    const dataRows = records.slice(1);
    return {
      headers: first,
      rows: dataRows.slice(0, maxPreviewRows),
      totalDataRows: dataRows.length,
    };
  }

  return {
    headers: ['QuestionText (Col 1)', 'Type (Col 2)', 'Marks (Col 3)', 'CorrectAnswer (Col 4)', 'Difficulty (Col 5)'],
    rows: records.slice(0, maxPreviewRows),
    totalDataRows: records.length,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isBulkImportResult(payload: unknown): payload is BulkQuestionImportResult {
  if (!payload || typeof payload !== 'object') return false;
  return (
    'totalRows' in payload &&
    'importedCount' in payload &&
    'failedCount' in payload &&
    Array.isArray((payload as BulkQuestionImportResult).errors)
  );
}

export function CsvBulkImportModal({
  open,
  onClose,
  categories,
  subjects,
  topics,
  defaultCategoryId,
  defaultSubjectId,
  defaultTopicId,
}: CsvBulkImportModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [csvRawText, setCsvRawText] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [categoryId, setCategoryId] = useState<string>(defaultCategoryId ?? '');
  const [subjectId, setSubjectId] = useState<string>(defaultSubjectId ?? '');
  const [topicId, setTopicId] = useState<string>(defaultTopicId ?? '');
  const [defaultStatus, setDefaultStatus] = useState<string>(String(QuestionStatus.Draft));
  const [skipInvalidRows, setSkipInvalidRows] = useState(true);
  const [result, setResult] = useState<BulkQuestionImportResult | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  useEffect(() => {
    if (open && !selectedFile) {
      setCategoryId(defaultCategoryId ?? '');
      setSubjectId(defaultSubjectId ?? '');
      setTopicId(defaultTopicId ?? '');
    }
  }, [open, defaultCategoryId, defaultSubjectId, defaultTopicId, selectedFile]);

  const availableSubjects = useMemo(() => {
    if (!categoryId) return subjects;
    return subjects.filter((s) => s.categoryId === categoryId || !s.categoryId);
  }, [subjects, categoryId]);

  const availableTopics = useMemo(() => {
    if (subjectId) return topics.filter((t) => t.subjectId === subjectId || !t.subjectId);
    if (categoryId) {
      const catSubjectIds = new Set(availableSubjects.map((s) => s.id));
      return topics.filter((t) => catSubjectIds.has(t.subjectId));
    }
    return topics;
  }, [topics, subjectId, categoryId, availableSubjects]);

  const preview = useMemo<ParsedCsvPreview | null>(() => {
    if (!csvRawText) return null;
    return parseCsvPreview(csvRawText);
  }, [csvRawText]);

  const resetState = () => {
    setSelectedFile(null);
    setCsvRawText('');
    setResult(null);
    setDragActive(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Invalid file type', 'Please select a .csv file.');
      return;
    }

    if (file.size === 0) {
      toast.error('Empty file', 'The selected CSV file is empty.');
      return;
    }

    if (file.size > MAX_CSV_BYTES) {
      toast.error('File too large', 'Maximum supported CSV size is 10 MB.');
      return;
    }

    try {
      const text = await file.text();
      setSelectedFile(file);
      setCsvRawText(text);
      setResult(null);
    } catch {
      toast.error('Unable to read file', 'Check file permissions and encoding (UTF-8 recommended).');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    void handleFileSelected(dropped);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const blob = await questionsApi.downloadCsvTemplate();
      downloadBlob(blob, 'questions_import_template.csv');
      toast.success('Template downloaded', 'Fill in your questions and upload the CSV here.');
    } catch (err) {
      toast.error('Template download failed', extractApiError(err).message);
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (dryRun: boolean) => {
      if (!selectedFile) throw new Error('Please choose a CSV file first.');
      return questionsApi.importCsv(selectedFile, {
        dryRun,
        skipInvalidRows,
        defaultCategoryId: categoryId || undefined,
        defaultSubjectId: subjectId || undefined,
        defaultTopicId: topicId || undefined,
        defaultStatus: Number(defaultStatus) as QuestionStatus,
      });
    },
    onSuccess: (data) => {
      setResult(data);
      if (data.dryRun) {
        if (data.failedCount === 0) {
          toast.success('Validation passed', `${data.importedCount} question(s) ready to import.`);
        } else {
          toast.warning(
            'Validation completed with warnings',
            `${data.importedCount} valid, ${data.failedCount} invalid row(s).`,
          );
        }
        return;
      }

      queryClient.invalidateQueries({ queryKey: ['questions'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.questions.categories });
      queryClient.invalidateQueries({ queryKey: ['questions', 'subjects'] });
      queryClient.invalidateQueries({ queryKey: ['questions', 'topics'] });

      if (data.failedCount === 0) {
        toast.success('Questions imported', `${data.importedCount} question(s) added to the Question Bank.`);
        handleClose();
      } else {
        toast.warning(
          'Partial CSV import completed',
          `Imported ${data.importedCount} question(s), skipped ${data.failedCount} invalid row(s).`,
        );
      }
    },
    onError: (err) => {
      if (axios.isAxiosError(err) && isBulkImportResult(err.response?.data)) {
        const errorPayload = err.response.data;
        setResult(errorPayload);
        toast.error('CSV validation failed', errorPayload.message);
        return;
      }
      toast.error('Import failed', extractApiError(err).message);
    },
  });

  const canSubmit = Boolean(selectedFile) && !preview?.parseError && (preview?.totalDataRows ?? 0) > 0;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Bulk Import Questions (CSV)"
      description="Upload a UTF-8 CSV file to validate and import MCQ, Multiple Correct, True/False, Subjective, Fill-in-the-Blanks, or Code questions at once."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={handleClose}>
            {result && !result.dryRun && result.importedCount > 0 ? 'Done' : 'Cancel'}
          </Button>
          <Button
            variant="outline"
            disabled={!canSubmit || uploadMutation.isPending}
            isLoading={uploadMutation.isPending && uploadMutation.variables === true}
            onClick={() => uploadMutation.mutate(true)}
            leftIcon={<ShieldCheck className="h-4 w-4" />}
          >
            Validate CSV
          </Button>
          <Button
            disabled={!canSubmit || uploadMutation.isPending}
            isLoading={uploadMutation.isPending && uploadMutation.variables === false}
            onClick={() => uploadMutation.mutate(false)}
            leftIcon={<Upload className="h-4 w-4" />}
          >
            Import {preview?.totalDataRows ? `(${preview.totalDataRows})` : 'Questions'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Sample Template Banner */}
        <div className="flex flex-col gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-indigo-900/50 dark:bg-indigo-950/30">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Need a formatting template?
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Download our sample CSV pre-populated with MCQ, Multiple Correct, True/False, Fill-in-the-Blanks, and Code rows.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowGuide((prev) => !prev)}
              rightIcon={showGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            >
              Column Guide
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={downloadingTemplate}
              onClick={handleDownloadTemplate}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Sample CSV
            </Button>
          </div>
        </div>

        {/* Collapsible CSV Column Reference */}
        {showGuide && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            <p className="mb-2 font-semibold text-slate-900 dark:text-white">
              Supported CSV Columns (case-insensitive)
            </p>
            <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
              <p><span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">QuestionText*</span> — Question prompt text (required)</p>
              <p><span className="font-mono font-semibold">Type</span> — MCQ, MultipleCorrect, TrueFalse, Subjective, LongAnswer, CodeEvaluation, FillInTheBlanks</p>
              <p><span className="font-mono font-semibold">OptionA .. OptionF</span> — Answer choices for MCQ / MultipleCorrect / TrueFalse</p>
              <p><span className="font-mono font-semibold">CorrectAnswer</span> — Option letter (A–F), 1-based index, exact option text, True/False, or text rubric</p>
              <p><span className="font-mono font-semibold">CorrectOptions</span> — Pipe-separated letters/texts for MultipleCorrect (e.g. <code className="font-mono">A|C</code>)</p>
              <p><span className="font-mono font-semibold">Marks / NegativeMarks</span> — Positive marks (default 1) and optional penalty</p>
              <p><span className="font-mono font-semibold">Difficulty</span> — Easy, Medium, Hard, or Expert</p>
              <p><span className="font-mono font-semibold">Category / Subject / Topic</span> — Taxonomy names (auto-created hierarchically) or IDs</p>
              <p><span className="font-mono font-semibold">Explanation / CodeSnippet / Status</span> — Optional explanation, starter code, and Draft/Published</p>
            </div>
          </div>
        )}

        {/* Drag & Drop File Uploader */}
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={cn(
            'rounded-2xl border-2 border-dashed p-6 text-center transition-colors',
            dragActive
              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
              : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900/40',
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              void handleFileSelected(e.target.files?.[0]);
            }}
          />

          {!selectedFile ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Drag and drop your CSV file here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports UTF-8 CSV files up to 10 MB (max 2,000 questions per upload)
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-1"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose CSV File
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatBytes(selectedFile.size)}
                    {preview && !preview.parseError ? ` · ${preview.totalDataRows} question row(s) detected` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change File
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-label="Remove CSV file"
                  onClick={resetState}
                >
                  <X className="h-4 w-4 text-slate-500" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Client-side CSV Parse Error */}
        {preview?.parseError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{preview.parseError}</span>
          </div>
        )}

        {/* Import Options */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Default Category (fallback when blank in CSV)"
            placeholder="Use CSV Category / Uncategorized"
            value={categoryId}
            onChange={(e) => {
              const nextCat = e.target.value;
              setCategoryId(nextCat);
              const curSub = subjects.find((s) => s.id === subjectId);
              if (nextCat && curSub && curSub.categoryId !== nextCat) {
                setSubjectId('');
                setTopicId('');
              }
            }}
            options={categories.map((c) => ({ label: c.name, value: c.id }))}
          />
          <Select
            label="Default Subject (fallback when blank in CSV)"
            placeholder="Use CSV Subject / None"
            value={subjectId}
            onChange={(e) => {
              const nextSub = e.target.value;
              setSubjectId(nextSub);
              const subObj = subjects.find((s) => s.id === nextSub);
              if (subObj?.categoryId && !categoryId) {
                setCategoryId(subObj.categoryId);
              }
              const curTopic = topics.find((t) => t.id === topicId);
              if (nextSub && curTopic && curTopic.subjectId !== nextSub) {
                setTopicId('');
              }
            }}
            options={availableSubjects.map((s) => ({ label: s.name, value: s.id }))}
          />
          <Select
            label="Default Topic (fallback when blank in CSV)"
            placeholder="Use CSV Topic / None"
            value={topicId}
            onChange={(e) => {
              const nextTopic = e.target.value;
              setTopicId(nextTopic);
              const topObj = topics.find((t) => t.id === nextTopic);
              if (topObj?.subjectId && !subjectId) {
                setSubjectId(topObj.subjectId);
                const subObj = subjects.find((s) => s.id === topObj.subjectId);
                if (subObj?.categoryId && !categoryId) {
                  setCategoryId(subObj.categoryId);
                }
              }
            }}
            options={availableTopics.map((t) => ({ label: t.name, value: t.id }))}
          />
          <Select
            label="Default Question Status"
            value={defaultStatus}
            onChange={(e) => setDefaultStatus(e.target.value)}
            options={[
              { label: 'Draft (Recommended for review)', value: String(QuestionStatus.Draft) },
              { label: 'Published (Immediately available)', value: String(QuestionStatus.Published) },
            ]}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <input
            type="checkbox"
            checked={skipInvalidRows}
            onChange={(e) => setSkipInvalidRows(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            <span className="block font-semibold text-slate-900 dark:text-white">
              Skip invalid rows and import remaining valid questions
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Uncheck to enforce all-or-nothing validation (aborts import if any row has an error).
            </span>
          </span>
        </label>

        {/* First 5 Rows Client Preview */}
        {preview && !preview.parseError && preview.rows.length > 0 && !result && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                File Preview (showing {preview.rows.length} of {preview.totalDataRows} row{preview.totalDataRows === 1 ? '' : 's'})
              </p>
              <Badge variant="info">{preview.headers.length} columns</Badge>
            </div>
            <div className="max-h-52 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/70">
                  <tr>
                    <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300">#</th>
                    {preview.headers.slice(0, 8).map((h, i) => (
                      <th key={i} className="whitespace-nowrap px-3 py-2 font-semibold text-slate-600 dark:text-slate-300">
                        {h || `Col ${i + 1}`}
                      </th>
                    ))}
                    {preview.headers.length > 8 && (
                      <th className="whitespace-nowrap px-3 py-2 font-semibold text-slate-400">
                        +{preview.headers.length - 8} more
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {preview.rows.map((r, rIdx) => (
                    <tr key={rIdx}>
                      <td className="px-3 py-2 font-mono text-slate-400">{rIdx + 1}</td>
                      {preview.headers.slice(0, 8).map((_, cIdx) => (
                        <td
                          key={cIdx}
                          className="max-w-[180px] truncate px-3 py-2 text-slate-700 dark:text-slate-200"
                          title={r[cIdx] ?? ''}
                        >
                          {r[cIdx] || <span className="text-slate-400">—</span>}
                        </td>
                      ))}
                      {preview.headers.length > 8 && <td className="px-3 py-2 text-slate-400">…</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Server Validation / Import Results */}
        {result && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.failedCount === 0 ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                )}
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {result.message}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="neutral">Total: {result.totalRows}</Badge>
                <Badge variant="success">
                  {result.dryRun ? 'Valid' : 'Imported'}: {result.importedCount}
                </Badge>
                {result.failedCount > 0 && (
                  <Badge variant="danger">Errors: {result.failedCount}</Badge>
                )}
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="max-h-52 overflow-y-auto rounded-lg border border-rose-200 bg-white dark:border-rose-900/50 dark:bg-slate-950">
                <table className="min-w-full divide-y divide-rose-100 text-left text-xs dark:divide-rose-900/40">
                  <thead className="bg-rose-50/80 dark:bg-rose-950/40">
                    <tr>
                      <th className="px-3 py-2 font-semibold text-rose-800 dark:text-rose-200">CSV Row</th>
                      <th className="px-3 py-2 font-semibold text-rose-800 dark:text-rose-200">Question</th>
                      <th className="px-3 py-2 font-semibold text-rose-800 dark:text-rose-200">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {result.errors.map((err, idx) => (
                      <tr key={`${err.rowNumber}-${idx}`}>
                        <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold text-rose-600 dark:text-rose-400">
                          Row {err.rowNumber}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-2 text-slate-600 dark:text-slate-300">
                          {err.questionPreview || <span className="italic text-slate-400">(blank)</span>}
                        </td>
                        <td className="px-3 py-2 text-rose-700 dark:text-rose-300">{err.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
