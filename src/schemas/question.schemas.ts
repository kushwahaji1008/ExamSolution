import { z } from 'zod';
import { QuestionType } from '@/types/question.types';

export const createQuestionSchema = z.object({
  questionText: z.string().trim().min(5, 'Question text must be at least 5 characters'),
  type: z.nativeEnum(QuestionType),
  marks: z.coerce.number().min(0.5, 'Marks must be at least 0.5'),
  negativeMarks: z.coerce.number().min(0).optional().nullable(),
  difficultyId: z.string().trim().min(1, 'Difficulty level is required'),
  categoryId: z.string().trim().optional().nullable(),
  subjectId: z.string().trim().optional().nullable(),
  topicId: z.string().trim().optional().nullable(),
  explanation: z.string().trim().optional().nullable(),
  codeSnippet: z.string().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  correctAnswer: z.string().optional().nullable(),
});

export type CreateQuestionFormValues = z.infer<typeof createQuestionSchema>;
