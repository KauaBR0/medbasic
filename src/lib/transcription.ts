export type LocalSpeechAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable';

interface LocalSpeechOptions {
  langs: string[];
  processLocally: true;
  quality: 'dictation';
}

interface LocalSpeechAlternative {
  transcript: string;
}

interface LocalSpeechResult {
  readonly isFinal: boolean;
  readonly 0: LocalSpeechAlternative;
}

export interface LocalSpeechResultEvent extends Event {
  readonly results: ArrayLike<LocalSpeechResult>;
}

export interface LocalSpeechErrorEvent extends Event {
  readonly error: string;
  readonly message: string;
}

export interface LocalSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally: boolean;
  onresult: ((event: LocalSpeechResultEvent) => void) | null;
  onerror: ((event: LocalSpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface LocalSpeechRecognitionConstructor {
  new (): LocalSpeechRecognition;
  available?: (options: LocalSpeechOptions) => Promise<LocalSpeechAvailability>;
  install?: (options: LocalSpeechOptions) => Promise<boolean>;
}

declare global {
  interface Window {
    SpeechRecognition?: LocalSpeechRecognitionConstructor;
    webkitSpeechRecognition?: LocalSpeechRecognitionConstructor;
  }
}

const LANGUAGE = 'pt-BR';
const LOCAL_DICTATION_OPTIONS: LocalSpeechOptions = {
  langs: [LANGUAGE],
  processLocally: true,
  quality: 'dictation',
};

function getRecognitionConstructor(): LocalSpeechRecognitionConstructor | undefined {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

export async function getLocalSpeechAvailability(): Promise<LocalSpeechAvailability> {
  const constructor = getRecognitionConstructor();
  if (!constructor?.available || !constructor.install) return 'unavailable';
  return constructor.available(LOCAL_DICTATION_OPTIONS);
}

export async function installLocalSpeechLanguage(): Promise<boolean> {
  const constructor = getRecognitionConstructor();
  if (!constructor?.install) return false;
  return constructor.install(LOCAL_DICTATION_OPTIONS);
}

export function createLocalSpeechRecognition(): LocalSpeechRecognition | null {
  const constructor = getRecognitionConstructor();
  if (!constructor) return null;

  const recognition = new constructor();
  recognition.lang = LANGUAGE;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.processLocally = true;
  return recognition;
}

export interface TranscriptRefiner {
  refine(transcript: string): Promise<string>;
}

export async function prepareTranscript(
  transcript: string,
  refiner?: TranscriptRefiner
): Promise<string> {
  const trimmedTranscript = transcript.trim();
  if (!trimmedTranscript) throw new Error('A transcrição está vazia.');

  const prepared = refiner ? await refiner.refine(trimmedTranscript) : trimmedTranscript;
  if (!prepared.trim()) throw new Error('A etapa de preparação retornou uma transcrição vazia.');
  return prepared.trim();
}
