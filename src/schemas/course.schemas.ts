import { z } from 'zod';
import { isValidYouTubeUrl } from '@/lib/youtube';
import { CourseLevel, CurriculumType } from '@/types/course.types';

export const createCourseSchema = z.object({
  title: z.string().trim().min(3, 'Course title must be at least 3 characters'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),
  thumbnailUrl: z.string().trim().optional(),
  level: z.nativeEnum(CourseLevel),
  coursePrice: z.coerce
    .number()
    .min(0, 'Price cannot be negative')
    .max(1_000_000, 'Price cannot exceed 1,000,000'),
});

export const createSectionSchema = z.object({
  title: z.string().trim().min(2, 'Section title is required'),
});

export const createCurriculumItemSchema = z
  .object({
    title: z.string().trim().min(2, 'Item title is required'),
    type: z.nativeEnum(CurriculumType),
    contentUrl: z.string().trim().min(1, 'Content URL or uploaded PDF URL is required'),
    isFreePreview: z.boolean(),
    durationSeconds: z.coerce.number().int().min(0),
  })
  .superRefine((val, ctx) => {
    if (val.type === CurriculumType.Video && !isValidYouTubeUrl(val.contentUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['contentUrl'],
        message: 'Video items must use a valid YouTube URL (e.g., https://www.youtube.com/watch?v=... or https://youtu.be/...).',
      });
    }
  });

export type CreateCourseFormValues = z.infer<typeof createCourseSchema>;
export type CreateSectionFormValues = z.infer<typeof createSectionSchema>;
export type CreateCurriculumItemFormValues = z.infer<typeof createCurriculumItemSchema>;
