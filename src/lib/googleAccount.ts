/** Choosing a Google account with Android's own dialog. The Windows app's way is in the `.web` file. */

import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import type { User } from '@supabase/supabase-js';

import { GOOGLE_WEB_CLIENT_ID, supabase } from '@/lib/supabase';

export function prepareGoogle() {
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
}

/** Null when the listener changed their mind. */
export async function signInWithGoogle(): Promise<User | null> {
  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response) || !response.data.idToken) return null;
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: response.data.idToken });
  if (error) throw error;
  return data.user;
}

/** Only the Windows app waits on a browser; Android's dialog has its own way out. */
export function cancelGoogle() {}

export async function signOutOfGoogle() {
  await GoogleSignin.signOut();
}
