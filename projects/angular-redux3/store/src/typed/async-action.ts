import { AnyAction } from 'redux';

import { AbstractStore } from '../abstract/store.abstract';
import { TypedActionCreator, createTypedAction } from './create-action';

export interface AsyncRequestPayload<Argument> {
    requestId: string;
    argument: Argument;
}

export interface AsyncFulfilledPayload<Argument, Result> extends AsyncRequestPayload<Argument> {
    result: Result;
}

export interface AsyncRejectedPayload<Argument> extends AsyncRequestPayload<Argument> {
    error: unknown;
}

export interface AsyncRequestContext {
    requestId: string;
    signal: AbortSignal;
}

export interface AsyncRequestHandle<Result> {
    requestId: string;
    promise: Promise<Result>;
    cancel: () => void;
}

export interface AsyncAction<Argument, Result> {
    readonly pending: TypedActionCreator<AsyncRequestPayload<Argument>>;
    readonly fulfilled: TypedActionCreator<AsyncFulfilledPayload<Argument, Result>>;
    readonly rejected: TypedActionCreator<AsyncRejectedPayload<Argument>>;
    run(
        store: AbstractStore<any>,
        argument: Argument,
        signal?: AbortSignal,
    ): AsyncRequestHandle<Result>;
}

export interface AsyncActionOptions {
    /** Abort the previous request for this action and store when a new one starts. */
    latestOnly?: boolean;
    /** Override request IDs for deterministic testing or application-specific IDs. */
    requestIdFactory?: () => string;
}

let nextRequestId = 0;

function createAbortError(): Error {
    const error = new Error('The async request was aborted.');
    error.name = 'AbortError';
    return error;
}

/**
 * Creates a typed async request lifecycle. `run()` dispatches pending,
 * fulfilled, and rejected actions and returns a cancellable promise handle.
 * Reducers can use `requestId` to ignore results from requests that are no
 * longer current.
 */
export function createAsyncAction<Argument, Result>(
    type: string,
    execute: (argument: Argument, context: AsyncRequestContext) => Result | PromiseLike<Result>,
    options: AsyncActionOptions = {},
): AsyncAction<Argument, Result> {
    const pending = createTypedAction<AsyncRequestPayload<Argument>>(`${type}/pending`);
    const fulfilled = createTypedAction<AsyncFulfilledPayload<Argument, Result>>(`${type}/fulfilled`);
    const rejected = createTypedAction<AsyncRejectedPayload<Argument>>(`${type}/rejected`);
    const activeRequests = new WeakMap<object, AbortController>();

    return {
        pending,
        fulfilled,
        rejected,
        run(store, argument, externalSignal) {
            const requestId = options.requestIdFactory?.() ?? `request-${++nextRequestId}`;
            const controller = new AbortController();
            const previousController = options.latestOnly ? activeRequests.get(store) : undefined;

            if (options.latestOnly) {
                activeRequests.set(store, controller);
            }
            previousController?.abort();

            const abortFromExternalSignal = () => controller.abort();
            if (externalSignal?.aborted) {
                controller.abort();
            } else {
                externalSignal?.addEventListener('abort', abortFromExternalSignal, { once: true });
            }

            const isCurrent = () => !options.latestOnly || activeRequests.get(store) === controller;
            const payload = { requestId, argument };
            store.dispatch(pending(payload) as AnyAction);
            let removeAbortListener: () => void = () => {};
            const aborted = new Promise<never>((_resolve, reject) => {
                const rejectOnAbort = () => reject(createAbortError());
                if (controller.signal.aborted) {
                    rejectOnAbort();
                    return;
                }
                controller.signal.addEventListener('abort', rejectOnAbort, { once: true });
                removeAbortListener = () => controller.signal.removeEventListener('abort', rejectOnAbort);
            });
            const execution = controller.signal.aborted
                ? Promise.reject<Result>(createAbortError())
                : Promise.resolve().then(() => execute(argument, { requestId, signal: controller.signal }));

            const promise = Promise.race([execution, aborted])
                .then(result => {
                    if (isCurrent()) {
                        store.dispatch(fulfilled({ ...payload, result }) as AnyAction);
                    }
                    return result;
                })
                .catch(error => {
                    if (isCurrent()) {
                        store.dispatch(rejected({ ...payload, error }) as AnyAction);
                    }
                    throw error;
                })
                .finally(() => {
                    removeAbortListener();
                    externalSignal?.removeEventListener('abort', abortFromExternalSignal);
                    if (isCurrent()) {
                        activeRequests.delete(store);
                    }
                });

            return {
                requestId,
                promise,
                cancel: () => controller.abort(),
            };
        },
    };
}
