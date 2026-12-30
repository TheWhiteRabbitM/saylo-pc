import '@testing-library/jest-dom/vitest';

import { toast } from 'sonner';
import { afterEach } from 'vitest';

import { resetExecutionEnvironment, setExecutionEnvironment } from '@/shared/execution-environment';

// Node-env specs (no happy-dom) transitively reach persistLocalStorage, which
// reads `localStorage`. Without a DOM the global is absent and every persisted
// read logs a recoverable error (persist.ts). Give those specs an in-memory
// store; DOM specs already have happy-dom's and skip this.
const usesLocalStorageShim = typeof globalThis.localStorage === 'undefined';
if (usesLocalStorageShim) {
  const store = new Map();
  globalThis.localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, String(value)),
    removeItem: key => void store.delete(key),
    clear: () => store.clear(),
  };
}

// Every resource (and, once it subscribes, every RxState) returns to its initial
// value here, so a spec never inherits a cached value or an `instead` override
// from the test before it. vitest runs `afterEach` hooks in reverse registration
// order and this file registers before any spec is imported, so this runs after
// Testing Library has already unmounted — nothing here emits into a mounted tree.
afterEach(() => {
  resetExecutionEnvironment();
  // sonner's store is a module singleton that replays active toasts to a Toaster that
  // subscribes later, so a toast one test left open would show up in the next test's Toaster.
  toast.dismiss();
  // A case may switch to 'runtime' to reach a real request; put every file back
  // on the test environment so the next case's mocks are served again.
  setExecutionEnvironment('test');
  // Unconditionally, not only for the Node shim: a persisted state resets to its
  // initial value without writing, so storage must be cleared with it or the
  // next case reads a value the state no longer holds.
  globalThis.localStorage.clear();
});

// Under the test environment every resource that declared a `.mock(...)` serves
// it, so a spec gets a working double without wiring one. Resources with no
// mock are untouched and still run their real request.
setExecutionEnvironment('test');
