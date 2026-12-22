import { AnyAction } from 'redux';

import { Middleware } from '../interfaces/reducer.interface';

export interface StoreDiagnosticTiming {
    action: AnyAction;
    durationMs: number;
}

export interface StoreDiagnosticsOptions {
    checkActions?: boolean;
    checkState?: boolean;
    warnAfterMs?: number;
    warnOnDuplicateActions?: boolean;
    warnOnUnhandledActions?: boolean;
    onTiming?: (timing: StoreDiagnosticTiming) => void;
    onNonSerializable?: (kind: 'action' | 'state', path: string, value: unknown) => void;
    /** Required when warnOnUnhandledActions is enabled. */
    isActionHandled?: (action: AnyAction, nextState: unknown) => boolean;
    onDuplicateAction?: (action: AnyAction) => void;
    onUnhandledAction?: (action: AnyAction) => void;
}

function nonSerializablePath(value: unknown, path: string, seen: WeakSet<object>): string | undefined {
    if (
        value === null
        || typeof value === 'string'
        || typeof value === 'boolean'
        || (typeof value === 'number' && Number.isFinite(value))
    ) {
        return undefined;
    }

    if (typeof value !== 'object') {
        return path;
    }

    const objectValue = value as object;
    if (seen.has(objectValue)) {
        return path;
    }
    seen.add(objectValue);

    if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1) {
            const result = nonSerializablePath(value[index], `${path}[${index}]`, seen);
            if (result) {
                return result;
            }
        }
        return undefined;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
        return path;
    }

    for (const key of Object.keys(value)) {
        const result = nonSerializablePath(
            (value as Record<string, unknown>)[key],
            path ? `${path}.${key}` : key,
            seen,
        );
        if (result) {
            return result;
        }
    }

    return undefined;
}

function reportNonSerializable(
    kind: 'action' | 'state',
    value: unknown,
    callback?: StoreDiagnosticsOptions['onNonSerializable'],
): void {
    const path = nonSerializablePath(value, '$', new WeakSet<object>());
    if (path === undefined) {
        return;
    }

    if (callback) {
        callback(kind, path, value);
    } else {
        console.warn(`[NgRedux diagnostics] Non-serializable ${kind} value at "${path}".`, value);
    }
}

/**
 * Creates opt-in diagnostics for the reducer middleware chain. It reports
 * non-serializable actions/state and optionally emits timing information.
 */
export function createStoreDiagnostics<RootState = unknown>(
    options: StoreDiagnosticsOptions = {},
): Middleware<RootState> {
    const {
        checkActions = true,
        checkState = true,
        warnAfterMs = 16,
    } = options;
    if (options.warnOnUnhandledActions && !options.isActionHandled) {
        throw new Error('isActionHandled must be provided when warnOnUnhandledActions is enabled.');
    }

    const seenActions = new WeakSet<object>();

    return (state, action, next) => {
        const start = globalThis.performance?.now() ?? Date.now();

        if (options.warnOnDuplicateActions) {
            if (seenActions.has(action)) {
                if (options.onDuplicateAction) {
                    options.onDuplicateAction(action);
                } else {
                    console.warn(`[NgRedux diagnostics] The same action object was dispatched more than once: ${action.type}.`);
                }
            } else {
                seenActions.add(action);
            }
        }

        if (checkActions) {
            reportNonSerializable('action', action, options.onNonSerializable);
        }

        const nextState = next(state, action);

        if (checkState) {
            reportNonSerializable('state', nextState, options.onNonSerializable);
        }

        if (options.warnOnUnhandledActions && !options.isActionHandled!(action, nextState)) {
            if (options.onUnhandledAction) {
                options.onUnhandledAction(action);
            } else {
                console.warn(`[NgRedux diagnostics] No reducer handled action: ${action.type}.`);
            }
        }

        const durationMs = (globalThis.performance?.now() ?? Date.now()) - start;
        if (options.onTiming) {
            options.onTiming({ action, durationMs });
        } else if (durationMs >= warnAfterMs) {
            console.warn(`[NgRedux diagnostics] ${action.type} took ${durationMs.toFixed(2)}ms.`);
        }

        return nextState;
    };
}
