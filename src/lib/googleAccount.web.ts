/** Choosing a Google account in the listener's own browser, for the Windows app. */

import type { User } from '@supabase/supabase-js';

import { desktop } from '@/desktop/bridge';
import { supabase } from '@/lib/supabase';

/** Served by `desktop/signin.js`, and allowed in Supabase's redirect addresses. */
const RETURN_TO = 'http://127.0.0.1:47831/signed-in';

export function prepareGoogle() {}

/** Null when the listener changed their mind. */
export async function signInWithGoogle(): Promise<User | null> {
  if (!desktop) return null;
  const started = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: RETURN_TO, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (started.error) throw started.error;
  const answer = await desktop.signIn(started.data.url);
  if (answer.error) throw new Error(answer.error);
  if (!answer.code) return null;
  const { data, error } = await supabase.auth.exchangeCodeForSession(answer.code);
  if (error) throw error;
  return data.user;
}

export function cancelGoogle() {
  desktop?.cancelSignIn();
}

export async function signOutOfGoogle() {}
