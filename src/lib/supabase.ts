/**
 * The Supabase project that keeps each listener's playlists and likes.
 * The publishable key is meant to ship in the app: row-level security is what
 * stops one listener reading another's row.
 */

import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { isDesktop } from '@/desktop/bridge';

const URL_ = 'https://jqtjfrzhkbltmmrcihfj.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_fKN69GwkrqoOEy2wyNEi1g_DmouNQGX';

/** The *Web application* OAuth client id. Sign-in stays hidden while it is empty. */
export const GOOGLE_WEB_CLIENT_ID =
  '878244882779-dokm66en8udj4vk04b13jefsn9v9u70v.apps.googleusercontent.com';

const ios = Platform.OS === 'ios';

export const accountsAvailable = (Platform.OS === 'android' || ios || isDesktop) && GOOGLE_WEB_CLIENT_ID.length > 0;

/** Android asks for an account first; iPhones and the Windows app also work without one. */
export const accountOptional = ios || isDesktop;

export const supabase = createClient(URL_, PUBLISHABLE_KEY, {
  // The phone and Windows apps sign in; elsewhere (web renders on a server) storage is left alone.
  auth: {
    storage: accountsAvailable ? AsyncStorage : undefined,
    autoRefreshToken: accountsAvailable,
    persistSession: accountsAvailable,
    detectSessionInUrl: false,
    // The browser's answer is only good together with a secret kept here.
    ...(ios || isDesktop ? { flowType: 'pkce' as const } : null),
  },
});

if (accountsAvailable) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
