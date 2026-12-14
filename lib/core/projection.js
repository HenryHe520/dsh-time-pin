/**
 * Session-projection registry compatibility for dsh-time-pin.
 *
 * Two supported DSH releases differ in how a plugin registers and reads a
 * Session projection:
 *
 * - `0.2.2-rc.5`: `ctx.sessionProjections.register(definition)` installs the
 *   unit synchronously and reads use the per-key
 *   `registry.stateOf(session, key)`.
 * - `0.3.0-rc.1`: `register()` returns a promise for a registration handle and
 *   reads use `handle.stateOf(session)`; the per-key read survives only as a
 *   deprecated fallback that returns `unknown`.
 *
 * These helpers keep one build running on both: track whether the registration
 * was thenable, keep the resolved handle when there is one, and prefer the
 * handle read while falling back to the registry read. Every read is contained
 * so a projection miss or a disposed handle degrades to `undefined` instead of
 * breaking `/pin`, the injected block or the status tool.
 *
 * @module dsh-time-pin/core/projection
 */

/**
 * Whether a registration result is a promise-like handle (DSH 0.3.0-rc.1)
 * rather than a synchronous result (DSH 0.2.2-rc.5).
 *
 * @param {unknown} value - value returned by `register()`.
 * @returns {boolean} whether the value is thenable.
 */
export function isThenableRegistration(value) {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof value.then === 'function'
  );
}

/**
 * Track a projection registration result.
 *
 * Returns a small holder whose `handle` is set once an asynchronous
 * registration resolves. A synchronous registration (0.2.2-rc.5) leaves the
 * holder empty, which makes {@link readProjectionState} use the registry read.
 *
 * @param {unknown} registration - value returned by `register()`.
 * @param {(error: unknown) => void} [onError] - receives a rejected registration.
 * @returns {{handle: object | null}} holder updated when the promise settles.
 */
export function trackProjectionRegistration(registration, onError) {
  const holder = { handle: null };
  if (!isThenableRegistration(registration)) return holder;
  Promise.resolve(registration).then(
    (handle) => {
      holder.handle = handle !== null && typeof handle === 'object' ? handle : null;
    },
    (error) => {
      if (typeof onError === 'function') onError(error);
    },
  );
  return holder;
}

/**
 * Read one registered projection state for a Session.
 *
 * Prefers the resolved 0.3 handle read and falls back to the per-key registry
 * read. Never throws: a session without the projection, a disposed handle or a
 * not-yet-settled registration all return `undefined`.
 *
 * @param {{stateOf?: Function} | null | undefined} registry - `ctx.sessionProjections`.
 * @param {{handle: object | null}} holder - result of {@link trackProjectionRegistration}.
 * @param {object | null | undefined} session - Session to read.
 * @param {string} key - projection key.
 * @returns {unknown} projection state, or `undefined`.
 */
export function readProjectionState(registry, holder, session, key) {
  if (session === null || session === undefined) return undefined;
  try {
    const handle = holder === null || holder === undefined ? null : holder.handle;
    if (handle !== null && handle !== undefined && typeof handle.stateOf === 'function') {
      return handle.stateOf(session);
    }
    if (registry !== null && registry !== undefined && typeof registry.stateOf === 'function') {
      return registry.stateOf(session, key);
    }
    return undefined;
  } catch {
    return undefined;
  }
}
