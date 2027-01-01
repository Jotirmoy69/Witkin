/**
 * savedUri - turns the saved address of a downloaded song into today's address.
 *
 * iOS moves the app's folder when the app is updated or installed again, so a
 * full path saved earlier points nowhere. Only the part after Documents lasts.
 */

import { Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const DOCUMENTS = '/Documents/';

export function savedUri(uri: string): string {
  if (Platform.OS !== 'ios' || !uri.startsWith('file:')) return uri;
  const at = uri.indexOf(DOCUMENTS);
  if (at < 0) return uri;
  return `${Paths.document.uri.replace(/\/+$/, '')}/${uri.slice(at + DOCUMENTS.length)}`;
}
