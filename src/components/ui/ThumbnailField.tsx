import { useRef, useState } from 'react';
import { ImagePlus, Link2, RotateCcw, Upload } from 'lucide-react';
import { storageApi } from '@/api/storage.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError } from '@/lib/utils';
import { Button } from './Button';
import { Input } from './Input';
import { ThumbnailImage, type ThumbnailKind } from './ThumbnailImage';

interface ThumbnailFieldProps {
  label?: string;
  value?: string | null;
  onChange: (nextUrl: string) => void;
  kind?: ThumbnailKind;
  disabled?: boolean;
}

export function ThumbnailField({
  label = 'Thumbnail Image',
  value,
  onChange,
  kind = 'course',
  disabled = false,
}: ThumbnailFieldProps) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Invalid image file', 'Please select a PNG, JPG, JPEG, WEBP, or GIF image.');
      return;
    }

    setUploading(true);
    try {
      const res = await storageApi.uploadThumbnail(file);
      onChange(res.url);
      toast.success('Thumbnail uploaded');
    } catch (err) {
      toast.error('Thumbnail upload failed', extractApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
        <span className="text-[11px] text-slate-400">
          {value?.trim() ? 'Custom thumbnail set' : 'Uses default image if left empty'}
        </span>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:w-44 dark:border-slate-700 dark:bg-slate-900">
          <ThumbnailImage src={value} alt={label} kind={kind} />
          {!value?.trim() && (
            <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
              <ImagePlus className="h-3 w-3" /> Default
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <Input
            placeholder="Paste image URL or upload an image file..."
            value={value ?? ''}
            disabled={disabled || uploading}
            onChange={(e) => onChange(e.target.value)}
            leftIcon={<Link2 className="h-3.5 w-3.5" />}
          />

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif,image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled}
              isLoading={uploading}
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="h-3.5 w-3.5" />}
            >
              Upload Image
            </Button>
            {Boolean(value?.trim()) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={disabled || uploading}
                onClick={() => onChange('')}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Use Default
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
