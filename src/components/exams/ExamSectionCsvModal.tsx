import { useEffect, useState, type DragEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { useToast } from '@/context/ToastContext';
import { cn, downloadBlob, extractApiError } from '@/lib/utils';
import type { ExamCsvImportResponse } from '@/types/exam.types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';

interface ExamSectionCsvModalProps {
  open: boolean;
  onClose: () => void;
  examId?: string;
  defaultSectionTitle?: string;
  existingSectionTitles?: string[];
  onImported: (result: ExamCsvImportResponse) => void;
}

const MAX_CSV_BYTES = 10 * 1024 * 1024;

function isExamCsvResponse(payload: unknown): payload is ExamCsvImportResponse {
  if (!payload || typeof payload !== 'object') return false;
  return (
    'totalRows' in payload &&
    'importedCount' in payload &&
    Array.isArray((payload as ExamCsvImportResponse).errors) &&
    Array.isArray((payload as ExamCsvImportResponse).sections)
  );
}

export function ExamSectionCsvModal({
  open,
  onClose,
  examId,
  defaultSectionTitle = 'Section 1',
  existingSectionTitles = [],
  onImported,
}: ExamSectionCsvModalProps) {
  const toast = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetSection, setTargetSection] = useState(defaultSectionTitle);
  const [skipInvalidRows, setSkipInvalidRows] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [result, setResult] = useState<ExamCsvImportResponse | null>(null);

  useEffect(() => {
    if (open) {
      setTargetSection(defaultSectionTitle || 'Section 1');
      setResult(null);
    }
  }, [open, defaultSectionTitle]);

  const resetFile = () => {
    setSelectedFile(null);
    setResult(null);
    setDragActive(false);
  };

  const handleClose = () => {
    resetFile();
    onClose();
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Invalid file', 'Please select a .csv file.');
      return;
    }
    if (file.size === 0) {
      toast.error('Empty file', 'The selected CSV file is empty.');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      toast.error('File too large', 'CSV file size must be 10 MB or smaller.');
      return;
    }
    setSelectedFile(file);
    setResult(null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTpl(true);
    try {
      const blob = await examsApi.downloadExamCsvTemplate();
      downloadBlob(blob, 'exam_section_questions_template.csv');
      toast.success('Template downloaded', 'Includes Section column for multi-section CSV upload.');
    } catch (err) {
      toast.error('Download failed', extractApiError(err).message);
    } finally {
      setDownloadingTpl(false);
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (dryRun: boolean) => {
      if (!selectedFile) throw new Error('Please choose a CSV file first.');
      return examsApi.importExamCsv(selectedFile, {
        examId,
        targetSectionTitle: targetSection.trim() || 'Section 1',
        dryRun,
        skipInvalidRows,
        attachToExam: false,
      });
    },
    onSuccess: (data) => {
      setResult(data);
      if (data.dryRun) {
        if (data.failedCount === 0) {
          toast.success(
            'Validation passed',
            `${data.importedCount} question(s) across ${data.sections.length} section(s).`,
          );
        } else {
          toast.warning(
            'Validation finished with warnings',
            `${data.importedCount} valid, ${data.failedCount} invalid row(s).`,
          );
        }
        return;
      }

      if (data.importedCount > 0) {
        onImported(data);
        if (data.failedCount === 0) {
          toast.success(
            'Exam questions imported',
            `Added ${data.importedCount} exam-only question(s) into ${data.sections.length} section(s).`,
          );
          handleClose();
        } else {
          toast.warning(
            'Partial exam CSV import',
            `Imported ${data.importedCount} question(s); skipped ${data.failedCount} invalid row(s).`,
          );
        }
      }
    },
    onError: (err) => {
      if (axios.isAxiosError(err) && isExamCsvResponse(err.response?.data)) {
        setResult(err.response.data);
        toast.error('CSV validation failed', err.response.data.message);
        return;
      }
      toast.error('Upload failed', extractApiError(err).message);
    },
  });

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Upload Exam-Only Questions (Section-wise CSV)"
      description="Questions uploaded here are exclusive to this exam only and will not appear in the shared Question Bank."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={handleClose}>
            {result && !result.dryRun && result.importedCount > 0 ? 'Done' : 'Cancel'}
          </Button>
          <Button
            variant="outline"
            disabled={!selectedFile || uploadMutation.isPending}
            isLoading={uploadMutation.isPending && uploadMutation.variables === true}
            onClick={() => uploadMutation.mutate(true)}
            leftIcon={<ShieldCheck className="h-4 w-4" />}
          >
            Validate CSV
          </Button>
          <Button
            disabled={!selectedFile || uploadMutation.isPending}
            isLoading={uploadMutation.isPending && uploadMutation.variables === false}
            onClick={() => uploadMutation.mutate(false)}
            leftIcon={<Upload className="h-4 w-4" />}
          >
            Add to Exam Sections
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-indigo-900/50 dark:bg-indigo-950/30">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                Private to this Exam Only + Multi-Section Support
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Include a <code className="font-mono font-semibold">Section</code> column in your CSV to populate multiple sections at once, or leave it blank to load all rows into the fallback section below.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setShowGuide((prev) => !prev)}
              rightIcon={showGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            >
              Guide
            </Button>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              isLoading={downloadingTpl}
              onClick={handleDownloadTemplate}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Section CSV Template
            </Button>
          </div>
        </div>

        {showGuide && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <p className="mb-1.5 font-semibold text-slate-900 dark:text-white">
              Supported Exam CSV Columns
            </p>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              <p><span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">Section</span> — Section title (e.g. Physics, Section A)</p>
              <p><span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">QuestionText*</span> — Prompt text (required)</p>
              <p><span className="font-mono font-semibold">Type</span> — MCQ, MultipleCorrect, TrueFalse, Subjective, LongAnswer, CodeEvaluation, FillInTheBlanks</p>
              <p><span className="font-mono font-semibold">OptionA .. OptionF</span> — Answer choices</p>
              <p><span className="font-mono font-semibold">CorrectAnswer / CorrectOptions</span> — A–F, exact option text, True/False, or <code className="font-mono">A|C</code></p>
              <p><span className="font-mono font-semibold">Marks / NegativeMarks / Difficulty</span> — Scoring &amp; Easy/Medium/Hard/Expert</p>
            </div>
          </div>
        )}

        {/* Default Section Title */}
        <div className="space-y-2">
          <Input
            label="Default / Target Section Name (used when CSV Section column is blank)"
            placeholder="e.g. Section A - Physics"
            value={targetSection}
            onChange={(e) => setTargetSection(e.target.value)}
          />
          {existingSectionTitles.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500">Existing sections:</span>
              {existingSectionTitles.map((title) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => setTargetSection(title)}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-0.5 font-medium transition-colors',
                    targetSection.trim().toLowerCase() === title.trim().toLowerCase()
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300',
                  )}
                >
                  {title}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dropzone */}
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
            'rounded-2xl border-2 border-dashed p-5 text-center transition-colors',
            dragActive
              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
              : 'border-slate-300 bg-slate-50/40 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900/40',
          )}
        >
          <label className="block cursor-pointer">
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {!selectedFile ? (
              <div className="flex flex-col items-center gap-1.5">
                <Upload className="h-6 w-6 text-indigo-600" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Drop your exam CSV here or click to browse
                </p>
                <p className="text-xs text-slate-500">UTF-8 .csv file, up to 10 MB (max 2,000 rows)</p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedFile.name}</p>
                    <p className="text-xs text-slate-500">
                      {(selectedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={(e) => {
                    e.preventDefault();
                    resetFile();
                  }}
                >
                  <X className="h-4 w-4 text-slate-500" />
                </Button>
              </div>
            )}
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={skipInvalidRows}
            onChange={(e) => setSkipInvalidRows(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          <span>Skip invalid rows and import valid ones</span>
        </label>

        {result && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.failedCount === 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                )}
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {result.message}
                </span>
              </div>
              <div className="flex gap-1.5">
                <Badge variant="neutral">Rows: {result.totalRows}</Badge>
                <Badge variant="success">
                  {result.dryRun ? 'Valid' : 'Imported'}: {result.importedCount}
                </Badge>
                {result.failedCount > 0 && <Badge variant="danger">Errors: {result.failedCount}</Badge>}
              </div>
            </div>

            {result.sections.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {result.sections.map((sec) => (
                  <div
                    key={sec.sectionTitle}
                    className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs dark:border-indigo-800 dark:bg-slate-950"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">{sec.sectionTitle}:</span>{' '}
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {sec.questionCount} Qs ({sec.totalMarks} marks)
                    </span>
                  </div>
                ))}
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-rose-200 bg-white dark:border-rose-900/50 dark:bg-slate-950">
                <table className="min-w-full divide-y divide-rose-100 text-left text-xs dark:divide-rose-900/40">
                  <thead className="bg-rose-50/80 dark:bg-rose-950/40">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Row</th>
                      <th className="px-2.5 py-1.5 font-semibold">Question</th>
                      <th className="px-2.5 py-1.5 font-semibold">Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {result.errors.map((err, i) => (
                      <tr key={i}>
                        <td className="px-2.5 py-1.5 font-mono text-rose-600">Row {err.rowNumber}</td>
                        <td className="max-w-[160px] truncate px-2.5 py-1.5">{err.questionPreview || '—'}</td>
                        <td className="px-2.5 py-1.5 text-rose-700 dark:text-rose-300">{err.error}</td>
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
