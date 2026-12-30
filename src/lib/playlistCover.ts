/**
 * A picture for a playlist. It is shrunk before being kept: it is stored inside
 * the playlist, which is saved on the phone and to the listener's account.
 */

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const SIZE = 360;

/** Returns a data URI, or null when the listener backs out. */
export async function pickPlaylistCover(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (picked.canceled) return null;
  const image = await ImageManipulator.manipulate(picked.assets[0].uri).resize({ width: SIZE }).renderAsync();
  const small = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  return small.base64 ? `data:image/jpeg;base64,${small.base64}` : null;
}
