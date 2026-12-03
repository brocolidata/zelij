import { writable } from 'svelte/store';

/** name -> { state: 'loading' | 'ready' | 'error', error?: string } (absent = not requested yet) */
export const sourceStatus = writable({});

export function setSourceStatus(name, status) {
  sourceStatus.update((current) => ({ ...current, [name]: status }));
}
