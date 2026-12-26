import type { SubjectId } from '../types';

/**
 * Groundwork contract for a future AI study provider.
 * No provider is configured in this build: no LLM calls, no keys, no local heuristics.
 */

export type AiDraftKind = 'flashcard' | 'mcq';

export interface AiDraft {
  id: string;
  kind: AiDraftKind;
  subject: SubjectId;
  /** Mandatory citation/reference; drafts without a source must not be saved. */
  source: string;
}

export interface AiFlashcardDraft extends AiDraft {
  kind: 'flashcard';
  front: string;
  back: string;
}

export interface AiMcqDraft extends AiDraft {
  kind: 'mcq';
  stem: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AiGenerateRequest {
  /** Source material (text/slides excerpt) used as the basis for drafts. */
  material: string;
  subject: SubjectId;
  /** Mandatory citation/reference for the source material. */
  source: string;
  maxFlashcards?: number;
  maxMcqs?: number;
}

export interface AiGenerateResult {
  drafts: (AiFlashcardDraft | AiMcqDraft)[];
  warnings?: string[];
}

export interface StudyAiProvider {
  readonly id: string;
  generate(req: AiGenerateRequest): Promise<AiGenerateResult>;
}

export const NOT_CONFIGURED = 'NOT_CONFIGURED' as const;

/** Placeholder status until a real StudyAiProvider implementation is wired in. */
export const studyAiProviderStatus: typeof NOT_CONFIGURED | string = NOT_CONFIGURED;
