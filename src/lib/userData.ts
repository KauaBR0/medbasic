import { useEffect, useRef } from 'react';
import type { Question } from '../types';
import { mergeBuiltInQuestions } from '../data/questions';
import {
  clearLegacyData,
  IMPORTABLE_KEYS,
  isValidPersisted,
  LEGACY_MIGRATION_OWNER_KEY,
  readStoredValue,
  saveStorage,
  useLocalStorageState,
} from './storage';
import { supabase } from './supabase';

export type UserDataKey = Exclude<(typeof IMPORTABLE_KEYS)[number], 'theme'>;
export type SyncState = 'saved' | 'syncing' | 'error';
export type SyncStateListener = (key: UserDataKey, state: SyncState, error?: string) => void;

const USER_DATA_KEYS = IMPORTABLE_KEYS.filter(
  (key): key is UserDataKey => key !== 'theme'
);
const SYNC_STATE_PREFIX = 'medbasic_hub_sync_v1_';

interface UserDataRow {
  key: string;
  value: unknown;
}

const queuedWrites = new Map<string, Promise<void>>();

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${canonicalJson(child)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function itemIdentity(key: UserDataKey, item: unknown): string {
  if (key === 'attempts' && typeof item === 'object' && item !== null) {
    const attempt = item as { questionId?: unknown; selectedIndex?: unknown; timestamp?: unknown };
    return `attempt:${attempt.questionId}:${attempt.selectedIndex}:${attempt.timestamp}`;
  }
  if (typeof item === 'object' && item !== null && 'id' in item && typeof item.id === 'string') {
    return `id:${item.id}`;
  }
  return `value:${canonicalJson(item)}`;
}

function itemIdentities(key: UserDataKey, item: unknown): string[] {
  if (key === 'subjects' && typeof item === 'object' && item !== null) {
    const subject = item as { id?: unknown; name?: unknown };
    return [
      ...(typeof subject.id === 'string' ? [`id:${subject.id}`] : []),
      ...(typeof subject.name === 'string'
        ? [`name:${subject.name.trim().toLocaleLowerCase('pt-BR')}`]
        : []),
    ];
  }
  return [itemIdentity(key, item)];
}

function mergeLegacyArray(key: UserDataKey, remote: unknown[], legacy: unknown[]): unknown[] {
  const merged = [...remote];
  const identities = new Set(remote.flatMap((item) => itemIdentities(key, item)));
  for (const item of legacy) {
    const itemKeys = itemIdentities(key, item);
    if (itemKeys.some((identity) => identities.has(identity))) continue;
    itemKeys.forEach((identity) => identities.add(identity));
    merged.push(item);
  }
  return merged;
}

function syncStateKey(userId: string, key: UserDataKey): string {
  return `${SYNC_STATE_PREFIX}${userId}_${key}`;
}

function clearDirtyMarkerIfCurrent(userId: string, key: UserDataKey, value: unknown): void {
  const markerKey = syncStateKey(userId, key);
  const marker = localStorage.getItem(markerKey);
  if (marker === canonicalJson(toCloudValue(key, value))) localStorage.removeItem(markerKey);
}

function normalizeUserData(key: UserDataKey, value: unknown): unknown {
  if (key === 'questions') {
    return mergeBuiltInQuestions(value as Question[]);
  }
  return value;
}

function toCloudValue(key: UserDataKey, value: unknown): unknown {
  if (key !== 'questions' || !Array.isArray(value)) return value;
  return value.filter(
    (question): question is Question =>
      typeof question === 'object' &&
      question !== null &&
      'id' in question &&
      typeof question.id === 'string' &&
      question.id.startsWith('q-user-')
  );
}

async function writeUserData(userId: string, key: UserDataKey, value: unknown): Promise<void> {
  const client = supabase;
  if (!client) throw new Error('O Supabase não está configurado.');

  const queueKey = `${userId}:${key}`;
  const previousWrite = queuedWrites.get(queueKey) ?? Promise.resolve();
  const nextWrite = previousWrite.catch(() => undefined).then(async () => {
    const cloudValue = toCloudValue(key, value);
    const { error } = await client.from('user_data').upsert(
      {
        user_id: userId,
        key,
        value: cloudValue,
      },
      { onConflict: 'user_id,key' }
    );
    if (error) throw error;
    clearDirtyMarkerIfCurrent(userId, key, value);
  });
  queuedWrites.set(queueKey, nextWrite);
  try {
    await nextWrite;
  } finally {
    if (queuedWrites.get(queueKey) === nextWrite) queuedWrites.delete(queueKey);
  }
}

export async function initializeUserData(
  userId: string,
  defaults: Record<UserDataKey, unknown>
): Promise<void> {
  if (!supabase) throw new Error('O Supabase não está configurado.');

  const { data, error } = await supabase
    .from('user_data')
    .select('key,value')
    .eq('user_id', userId);
  if (error) throw error;

  const remoteValues = new Map(
    ((data ?? []) as UserDataRow[])
      .filter((row) => USER_DATA_KEYS.includes(row.key as UserDataKey))
      .map((row) => [row.key, row.value])
  );

  const previousOwner = localStorage.getItem(LEGACY_MIGRATION_OWNER_KEY);
  const canMigrateLegacyData = previousOwner === null || previousOwner === userId;
  if (previousOwner === null) {
    localStorage.setItem(LEGACY_MIGRATION_OWNER_KEY, userId);
  }

  for (const key of USER_DATA_KEYS) {
    const remoteValue = remoteValues.get(key);
    const legacyValue = canMigrateLegacyData ? readStoredValue(key) : undefined;
    if (legacyValue !== undefined && !isValidPersisted(key, legacyValue)) {
      throw new Error(
        `Os dados locais de "${key}" não passaram na validação. Exporte um backup antes de continuar.`
      );
    }
    const dirtyMarker = localStorage.getItem(syncStateKey(userId, key));
    let dirtyValue = dirtyMarker === null ? undefined : readStoredValue(key, userId);
    if (dirtyMarker !== null) {
      if (dirtyValue === undefined || !isValidPersisted(key, dirtyValue)) {
        throw new Error(`Há alterações locais pendentes em "${key}", mas o cache não está disponível.`);
      }
      if (canonicalJson(toCloudValue(key, dirtyValue)) !== dirtyMarker) {
        throw new Error(`O cache local pendente de "${key}" mudou; exporte um backup antes de continuar.`);
      }
      if (legacyValue !== undefined && Array.isArray(dirtyValue) && Array.isArray(legacyValue)) {
        dirtyValue = mergeLegacyArray(key, dirtyValue, legacyValue);
      }
    }
    let value: unknown;

    if (remoteValue !== undefined && !isValidPersisted(key, remoteValue)) {
      throw new Error(`Os dados de "${key}" na conta estão inválidos; nenhum dado local foi alterado.`);
    }

    if (dirtyValue !== undefined) {
      value = dirtyValue;
      await writeUserData(userId, key, value);
    } else if (remoteValue !== undefined) {
      value =
        legacyValue !== undefined && Array.isArray(remoteValue) && Array.isArray(legacyValue)
          ? mergeLegacyArray(key, remoteValue, legacyValue)
          : remoteValue;
      if (legacyValue !== undefined) await writeUserData(userId, key, value);
    } else {
      value = normalizeUserData(key, legacyValue ?? defaults[key]);
      await writeUserData(userId, key, value);
    }

    value = normalizeUserData(key, value);
    if (!saveStorage(key, value, userId)) {
      throw new Error(`Não foi possível salvar a cópia local de "${key}". Verifique o espaço do navegador.`);
    }
  }

  if (canMigrateLegacyData) clearLegacyData();
}

export function useSyncedUserStorageState<T>(
  key: UserDataKey,
  fallback: T,
  userId: string | null,
  onSyncState: SyncStateListener
) {
  const [state, setState] = useLocalStorageState(key, fallback, userId ?? undefined);
  const skipInitialSync = useRef(true);
  const suppressNextSync = useRef<string | null>(null);
  const fallbackRef = useRef(fallback);
  const stateRef = useRef(state);

  useEffect(() => {
    fallbackRef.current = fallback;
  }, [fallback]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!userId) return;
    if (skipInitialSync.current) {
      skipInitialSync.current = false;
      return;
    }

    const cloudValue = toCloudValue(key, state);
    const version = canonicalJson(cloudValue);
    if (suppressNextSync.current !== null) {
      const isRemoteValue = suppressNextSync.current === version;
      suppressNextSync.current = null;
      if (isRemoteValue) return;
    }

    try {
      localStorage.setItem(syncStateKey(userId, key), version);
    } catch (error) {
      onSyncState(
        key,
        'error',
        error instanceof Error ? error.message : 'Não foi possível guardar alterações pendentes.'
      );
    }

    const syncNow = () => {
      onSyncState(key, 'syncing');
      void writeUserData(userId, key, state)
        .then(() => onSyncState(key, 'saved'))
        .catch((error: unknown) => {
          onSyncState(
            key,
            'error',
            error instanceof Error ? error.message : 'Falha desconhecida ao sincronizar.'
          );
        });
    };
    const timeoutId = window.setTimeout(syncNow, 700);
    const retryWhenOnline = () => {
      window.clearTimeout(timeoutId);
      syncNow();
    };
    window.addEventListener('online', retryWhenOnline);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('online', retryWhenOnline);
    };
  }, [key, onSyncState, state, userId]);

  useEffect(() => {
    const client = supabase;
    if (!userId || !client) return;
    let active = true;
    const channel = client
      .channel(`user-data-${userId}-${key}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_data',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (!active) return;
          const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as {
            key?: unknown;
            value?: unknown;
          };
          if (row.key !== key) return;

          const incoming =
            payload.eventType === 'DELETE' ? fallbackRef.current : row.value;
          if (!isValidPersisted(key, incoming)) {
            onSyncState(key, 'error', `Os dados remotos de "${key}" são inválidos.`);
            return;
          }

          if (localStorage.getItem(syncStateKey(userId, key)) !== null) {
            onSyncState(key, 'syncing');
            void writeUserData(userId, key, stateRef.current)
              .then(() => onSyncState(key, 'saved'))
              .catch((error: unknown) => {
                onSyncState(
                  key,
                  'error',
                  error instanceof Error ? error.message : 'Falha desconhecida ao sincronizar.'
                );
              });
            return;
          }

          const normalized = normalizeUserData(key, incoming);
          const incomingVersion = canonicalJson(toCloudValue(key, normalized));
          const currentVersion = canonicalJson(toCloudValue(key, stateRef.current));
          if (incomingVersion === currentVersion) return;

          suppressNextSync.current = incomingVersion;
          onSyncState(key, 'saved');
          setState(normalized as T);
        }
      )
      .subscribe((status, error) => {
        if (!active) return;
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onSyncState(
            key,
            'error',
            error?.message ?? 'A sincronização em tempo real foi desconectada.'
          );
        } else if (status === 'SUBSCRIBED') {
          if (localStorage.getItem(syncStateKey(userId, key)) === null) {
            onSyncState(key, 'saved');
            return;
          }
          onSyncState(key, 'syncing');
          void writeUserData(userId, key, stateRef.current)
            .then(() => onSyncState(key, 'saved'))
            .catch((syncError: unknown) => {
              onSyncState(
                key,
                'error',
                syncError instanceof Error ? syncError.message : 'Falha desconhecida ao sincronizar.'
              );
            });
        }
      });

    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [key, onSyncState, setState, userId]);

  return [state, setState] as const;
}

export async function syncUserBackup(
  userId: string,
  data: Record<string, unknown>
): Promise<void> {
  const updates = USER_DATA_KEYS.filter((key) => Object.hasOwn(data, key)).map((key) => {
    if (!isValidPersisted(key, data[key])) {
      throw new Error(`Os dados de "${key}" não passaram na validação.`);
    }
    return [key, toCloudValue(key, data[key])] as const;
  });

  if (updates.length === 0) throw new Error('O backup não contém dados sincronizáveis.');
  const client = supabase;
  if (!client) throw new Error('O Supabase não está configurado.');

  const payload = Object.fromEntries(updates);
  const { error } = await client.rpc('replace_my_user_data', { payload });
  if (error) throw error;
  USER_DATA_KEYS.forEach((key) => localStorage.removeItem(syncStateKey(userId, key)));
}
