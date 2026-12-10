/** Turns a failed save into a short message for the user. */
export function describeSaveError(error: unknown): string {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  if (name === 'QuotaExceededError') {
    return 'Browser storage is full, so changes are not saved. Export your project or remove unused images.';
  }
  const detail = error instanceof Error && error.message ? `: ${error.message}` : '';
  return `Changes could not be saved in this browser${detail}`;
}
