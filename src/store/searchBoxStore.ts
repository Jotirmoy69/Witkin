/** What is typed in the desktop app's top bar; the Search page looks it up. */

import { create } from 'zustand';

export const useSearchBoxStore = create<{ text: string }>(() => ({ text: '' }));
