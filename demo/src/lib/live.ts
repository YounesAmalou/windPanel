import { writable } from 'svelte/store';
import { createThemeSession } from '../../../src/lib/theme-session';

/** One session for the whole page, shared by the panel and the buttons around it. Browser only. */
export const session = createThemeSession();
export const tab = writable<'variables' | 'presets' | 'css'>('variables');
