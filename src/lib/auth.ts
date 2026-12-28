import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface AuthState {
  loading: boolean;
  user: User | null;
}

export function useSupabaseAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    loading: Boolean(supabase),
    user: null,
  });

  useEffect(() => {
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ loading: false, user: session?.user ?? null });
    });

    return () => subscription.unsubscribe();
  }, []);

  return state;
}
