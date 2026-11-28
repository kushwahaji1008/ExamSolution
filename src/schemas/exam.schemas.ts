import { z } from 'zod';
import { ExamType } from '@/types/exam.types';

export const createExamSchema = z
  .object({
    courseId: z.string().trim(),
    title: z.string().trim().min(3, 'Exam title must be at least 3 characters'),
    description: z.string().trim(),
    durationMinutes: z.coerce
      .number()
      .int('Duration must be a whole number of minutes')
      .min(1, 'Duration must be at least 1 minute')
      .max(1440, 'Duration cannot exceed 1440 minutes (24h)'),
    scheduledStartTime: z.string().optional().nullable(),
    scheduledEndTime: z.string().optional().nullable(),
    type: z.coerce.number().pipe(z.nativeEnum(ExamType)),
    totalMarks: z.coerce
      .number()
      .int('Total marks must be a whole number')
      .min(1, 'Total marks must be at least 1'),
    passingMarks: z.coerce
      .number()
      .int('Passing marks must be a whole number')
      .min(0, 'Passing marks cannot be negative'),
    price: z.coerce.number().min(0, 'Price cannot be negative').max(1_000_000, 'Price cannot exceed 1,000,000'),
    discountPrice: z.coerce
      .number()
      .min(0, 'Discount cannot be negative')
      .max(1_000_000, 'Discount cannot exceed 1,000,000'),
    instructionsHtml: z.string().optional().nullable(),
    requireProctoring: z.boolean(),
    preventTabSwitch: z.boolean(),
    randomizeQuestions: z.boolean(),
    allowReview: z.boolean(),
    showResultsImmediately: z.boolean(),
    enableAutoSubmit: z.boolean(),
    enableNegativeMarking: z.boolean(),
    negativeMarkingPercentage: z.coerce
      .number()
      .min(0, 'Factor must be between 0 and 1')
      .max(1, 'Factor must be between 0 and 1'),
  })
  .refine((data) => data.passingMarks <= data.totalMarks, {
    message: 'Passing marks cannot exceed total marks',
    path: ['passingMarks'],
  })
  .refine((data) => data.discountPrice === 0 || data.discountPrice <= data.price, {
    message: 'Discount price cannot exceed regular price',
    path: ['discountPrice'],
  })
  .refine(
    (data) => {
      if (!data.scheduledStartTime || !data.scheduledEndTime) return true;
      const start = new Date(data.scheduledStartTime).getTime();
      const end = new Date(data.scheduledEndTime).getTime();
      if (Number.isNaN(start) || Number.isNaN(end)) return true;
      return end >= start;
    },
    {
      message: 'Scheduled end time must be after start time',
      path: ['scheduledEndTime'],
    },
  );

export const createExamSeriesSchema = z.object({
  title: z.string().trim().min(3, 'Series title must be at least 3 characters'),
  description: z.string().trim(),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(1000, 'Series price max is 1000'),
});

export type CreateExamFormValues = z.infer<typeof createExamSchema>;
export type CreateExamSeriesFormValues = z.infer<typeof createExamSeriesSchema>;
