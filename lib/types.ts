import { z } from "zod";

export const QuestionTypeSchema = z.enum(["select", "multi", "text"]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const QuestionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: QuestionTypeSchema,
  options: z.array(z.string()).default([]),
  required: z.boolean().default(false),
});
export type Question = z.infer<typeof QuestionSchema>;

export const ParticipantSchema = z.object({
  name: z.string().min(1),
});
export type Participant = z.infer<typeof ParticipantSchema>;

// answers: questionId -> string (for multi, values joined by '|')
export const AnswersSchema = z.record(z.string(), z.string());
export type Answers = z.infer<typeof AnswersSchema>;

export const ResponseRowSchema = z.object({
  name: z.string(),
  answers: AnswersSchema,
  updatedAt: z.string().optional(),
});
export type ResponseRow = z.infer<typeof ResponseRowSchema>;

export const SubmitResponseSchema = z.object({
  name: z.string().min(1),
  answers: AnswersSchema,
});
export type SubmitResponse = z.infer<typeof SubmitResponseSchema>;

export const MULTI_SEPARATOR = "|";
