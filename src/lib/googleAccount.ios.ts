/**
 * Choosing a Google account on an iPhone, in the system's own sign-in sheet.
 * Google's iPhone library needs the app's bundle id, which changes when the
 * listener signs the app with their own Apple ID; this way does not.
 */

import type { User } from '@supabase/supabase-js';
import { dismissAuthSession, openAuthSessionAsync } from 'expo-web-browser';

import { supabase } from '@/lib/supabase';

/** The app's own scheme (app.json), allowed in Supabase's redirect addresses. */
const RETURN_TO = 'witkin://signed-in';

export function prepareGoogle() {}

/** Null when the listener changed their mind. */
export async function signInWithGoogle(): Promise<User | null> {
  const started = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: RETURN_TO, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (started.error) throw started.error;
  const answer = await openAuthSessionAsync(started.data.url, RETURN_TO);
  if (answer.type !== 'success') return null;
  const back = new URL(answer.url).searchParams;
  const code = back.get('code');
  if (!code) {
    if (back.get('error') === 'access_denied') return null;
    throw new Error(back.get('error_description') ?? 'no answer from Google');
  }
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return data.user;
}

export function cancelGoogle() {
  dismissAuthSession();
}

export async function signOutOfGoogle() {}
