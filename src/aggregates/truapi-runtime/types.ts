import { type ProductId } from '@parity/truapi';
import {
  type AuthState,
  type BundledStack,
  type ExecutableKind,
  type RequiredHostCallbacks,
  type TrUApiProductProvider,
} from '@parity/truapi-host';

/** The worker-backed runtime handle, narrowed to what the host actually calls. */
export type TruapiHostRuntime = {
  createProvider(product: { productId: ProductId; executionKind?: ExecutableKind }): Promise<TrUApiProductProvider>;
  disconnectSession(): Promise<void>;
  // Restores the session the core persisted, resolving once it is usable. Awaited at
  // boot: the core reports auth only on a *change*, so until this has run, silence
  // cannot be told apart from "signed out".
  activateStoredSession(): Promise<void>;
  dispose(): void;
};

export type TruapiRuntimeState = {
  runtime: TruapiHostRuntime | null;
  /** `null` until the core's first emission — distinct from `Disconnected`. */
  authState: AuthState | null;
  /**
   * True from the moment a full user logout begins until the renderer reloads.
   * The authenticated shell keeps a splash over itself while this holds, so the
   * teardown's intermediate signed-out renders and the onboarding redirect never
   * flash on screen. Only the reload clears it — by replacing the whole document.
   */
  loggingOut: boolean;
};

export type TruapiHostConfig = {
  host: {
    name: string;
    icon?: string;
    version?: string;
    /**
     * The kind of host, reported to products via `System.host_info`. Not sent in the
     * pairing handshake — the OS the phone shows comes from `platform` below.
     */
    platform: 'Desktop' | 'Web';
  };
  /**
   * The OS this host runs on (`macOS` + `26.1`), sent in the pairing handshake as the
   * `PlatformType` / `PlatformVersion` metadata so the mobile client can name this
   * device in its device list. Distinct from `host.platform`: a web build on macOS
   * reports `Web` there and `macOS` here. The key mirrors the core's config shape.
   */
  platform?: { type?: string; version?: string };
  stack: BundledStack;
  pairing: { deeplinkScheme: string };
};

/** Injection seam for tests; production supplies the real worker runtime. */
export type CreateRuntime = (callbacks: RequiredHostCallbacks, config: TruapiHostConfig) => Promise<TruapiHostRuntime>;
