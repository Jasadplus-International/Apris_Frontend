import { useEffect } from 'react';

/* ---------------------------------------------------------------------------
   Unsaved-work guard.

   Pages that hold edits the server has not seen register a guard. The shell
   consults it before an in-app page change, and each page installs a
   `beforeunload` warning while it is dirty. This is deliberately module-level
   (not React context): the secondary shell and its pages are separate deep
   trees, and navigation happens through callbacks rather than a router.
   ------------------------------------------------------------------------- */

const guards = new Set();

// Registers one dirty check. Returns its unregister function.
export function registerUnsavedGuard(fn) {
  guards.add(fn);
  return () => guards.delete(fn);
}

export function hasUnsavedWork() {
  for (const fn of guards) {
    try {
      if (fn()) return true;
    } catch { /* a broken guard must not block navigation */ }
  }
  return false;
}

// true when it is safe to leave (nothing dirty, or the user confirmed).
export function confirmLeaveUnsaved(
  message = 'You have unsaved changes. Leave this page and discard them?',
) {
  return !hasUnsavedWork() || window.confirm(message);
}

/**
 * Page hook: warns on tab close/refresh and registers with the shell while
 * `dirty` is true. The message is used by the shell's in-app confirm; browsers
 * show their own fixed wording for beforeunload.
 */
export function useUnsavedChanges(dirty, message) {
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    const unregister = registerUnsavedGuard(() => true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      unregister();
    };
  }, [dirty, message]);
}
