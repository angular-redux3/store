/**
 * Side-effect management for @angular-redux3/store.
 *
 * Provides an rxEffect utility for creating reactive side effects
 * that respond to store state changes, similar to NgRx Effects but
 * simpler and integrated with the Redux store.
 */

import { DestroyRef, inject, Injector, runInInjectionContext, Injectable } from '@angular/core';
import { Observable, Subject, Subscription, isObservable, EMPTY, merge } from 'rxjs';
import {
    catchError,
    exhaustMap,
    switchMap,
    mergeMap,
    concatMap,
    takeUntil,
    withLatestFrom,
    map,
    shareReplay,
} from 'rxjs/operators';
import { AnyAction } from 'redux';

import { NgRedux } from '../services/ng-redux.service';
import { Selector, Comparator } from '../interfaces/store.interface';

/**
 * Concurrency strategy for effect execution.
 */
export type EffectConcurrency = 'switch' | 'merge' | 'exhaust' | 'concat';

/**
 * Configuration for rxEffect.
 */
export interface RxEffectConfig {
    /** Concurrency strategy when multiple triggers arrive. Default: 'switch'. */
    concurrency?: EffectConcurrency;
    /** Whether to automatically re-subscribe on error. Default: true. */
    resubscribeOnError?: boolean;
}

/**
 * Return type for rxEffect — provides control over the effect lifecycle.
 */
export interface RxEffectRef {
    /** Manually trigger the effect (useful for imperative invocation). */
    trigger: () => void;
    /** Unsubscribe and stop the effect. */
    destroy: () => void;
}

/**
 * Creates a reactive side effect that runs when a store selector emits new values.
 * Automatically cleans up when the injection context (component/service) is destroyed.
 *
 * @example
 * ```typescript
 * @Component({ ... })
 * export class UserComponent {
 *   // Runs whenever the selected userId changes
 *   private loadUser = rxEffect(
 *     this.store,
 *     state => state.selectedUserId,
 *     userId => this.userService.loadUser(userId).pipe(
 *       tap(user => this.store.dispatch({ type: 'USER_LOADED', payload: user })),
 *       catchError(err => {
 *         this.store.dispatch({ type: 'USER_LOAD_FAILED', payload: err.message });
 *         return EMPTY;
 *       })
 *     ),
 *     { concurrency: 'switch' }
 *   );
 *
 *   constructor(
 *     private store: NgRedux<AppState>,
 *     private userService: UserService,
 *   ) {}
 * }
 * ```
 *
 * @template RootState The root state type.
 * @template Selected The type of the selected value.
 * @param store The NgRedux store instance.
 * @param selector A selector to pick state.
 * @param effectFn A function that receives the selected value and returns an Observable.
 * @param config Optional effect configuration.
 * @returns An RxEffectRef for manual control.
 */
export function rxEffect<RootState, Selected>(
    store: NgRedux<RootState>,
    selector: Selector<RootState, Selected>,
    effectFn: (value: Selected) => Observable<any>,
    config?: RxEffectConfig,
): RxEffectRef {
    const { concurrency = 'switch', resubscribeOnError = true } = config ?? {};
    const destroy$ = new Subject<void>();
    const manualTrigger$ = new Subject<void>();
    let subscription: Subscription;

    const selected$ = store.select<Selected>(selector).pipe(
        shareReplay({ bufferSize: 1, refCount: true }),
    );
    const source$ = merge(
        manualTrigger$.pipe(
            withLatestFrom(selected$),
            map(([, value]) => value),
        ),
        selected$,
    ).pipe(takeUntil(destroy$));

    const flattenOp = getFlattenOperator(concurrency);

    function subscribe() {
        subscription = source$.pipe(
            flattenOp((value: Selected) => {
                try {
                    const result = effectFn(value);
                    return isObservable(result) ? result.pipe(
                        catchError(err => {
                            console.error('[rxEffect] Error in effect:', err);
                            return EMPTY;
                        })
                    ) : EMPTY;
                } catch (err) {
                    console.error('[rxEffect] Sync error in effect:', err);
                    return EMPTY;
                }
            })
        ).subscribe({
            error: (err) => {
                console.error('[rxEffect] Unhandled error:', err);
                if (resubscribeOnError) {
                    subscribe(); // Re-subscribe on error
                }
            }
        });
    }

    subscribe();

    function cleanup() {
        destroy$.next();
        destroy$.complete();
        manualTrigger$.complete();
        subscription?.unsubscribe();
    }

    // Auto-cleanup in injection context
    try {
        const destroyRef = inject(DestroyRef);
        destroyRef.onDestroy(cleanup);
    } catch {
        // Not in injection context — user manages lifecycle
    }

    return {
        trigger: () => manualTrigger$.next(),
        destroy: cleanup,
    };
}

/**
 * Creates a side effect that listens for specific action types.
 *
 * @example
 * ```typescript
 * const effect = rxActionEffect(
 *   store,
 *   ['FETCH_USERS', 'REFRESH_USERS'],
 *   action => userService.fetchUsers().pipe(
 *     map(users => ({ type: 'USERS_LOADED', payload: users })),
 *     tap(resultAction => store.dispatch(resultAction))
 *   )
 * );
 * ```
 *
 * @param store The NgRedux store instance.
 * @param actionTypes Array of action types to listen for.
 * @param effectFn Function that receives the action and returns an Observable.
 * @param config Optional configuration.
 * @returns An RxEffectRef.
 */
export function rxActionEffect<RootState>(
    store: NgRedux<RootState>,
    actionTypes: string[],
    effectFn: (action: AnyAction) => Observable<any>,
    config?: RxEffectConfig,
): RxEffectRef {
    const { concurrency = 'switch', resubscribeOnError = true } = config ?? {};
    const destroy$ = new Subject<void>();
    const actionSubject$ = new Subject<AnyAction>();
    let subscription: Subscription;

    const actionSet = new Set(actionTypes);
    const flattenOp = getFlattenOperator(concurrency);

    let lastAction: AnyAction | undefined;
    const removeActionListener = addDispatchListener(store, action => {
        if (action?.type && actionSet.has(action.type)) {
            lastAction = action;
            actionSubject$.next(action);
        }
    });

    function subscribe() {
        subscription = actionSubject$.pipe(
            takeUntil(destroy$),
            flattenOp((action: AnyAction) => {
                try {
                    const result = effectFn(action);
                    return isObservable(result) ? result.pipe(
                        catchError(err => {
                            console.error('[rxActionEffect] Error in effect:', err);
                            return EMPTY;
                        })
                    ) : EMPTY;
                } catch (err) {
                    console.error('[rxActionEffect] Sync error in effect:', err);
                    return EMPTY;
                }
            })
        ).subscribe({
            error: (err) => {
                console.error('[rxActionEffect] Unhandled error:', err);
                if (resubscribeOnError) {
                    subscribe();
                }
            }
        });
    }

    subscribe();

    // Auto-cleanup in injection context
    try {
        const destroyRef = inject(DestroyRef);
        destroyRef.onDestroy(() => cleanup());
    } catch {
        // Not in injection context — user manages lifecycle
    }

    function cleanup() {
        destroy$.next();
        destroy$.complete();
        actionSubject$.complete();
        subscription?.unsubscribe();
        removeActionListener();
    }

    return {
        trigger: () => {
            if (lastAction) {
                actionSubject$.next(lastAction);
            }
        },
        destroy: cleanup,
    };
}

interface DispatchInterception {
    originalDispatch: NgRedux<any>['dispatch'];
    wrappedDispatch: NgRedux<any>['dispatch'];
    listeners: Set<(action: AnyAction) => void>;
}

const dispatchInterceptions = new WeakMap<NgRedux<any>, DispatchInterception>();

function addDispatchListener(
    store: NgRedux<any>,
    listener: (action: AnyAction) => void,
): () => void {
    let interception = dispatchInterceptions.get(store);

    if (!interception) {
        const originalDispatch = store.dispatch;
        const listeners = new Set<(action: AnyAction) => void>();
        const wrappedDispatch = ((action: AnyAction) => {
            const result = originalDispatch.call(store, action);
            for (const actionListener of Array.from(listeners)) {
                actionListener(action);
            }
            return result;
        }) as typeof store.dispatch;

        interception = { originalDispatch, wrappedDispatch, listeners };
        dispatchInterceptions.set(store, interception);
        store.dispatch = wrappedDispatch;
    }

    interception.listeners.add(listener);

    return () => {
        const current = dispatchInterceptions.get(store);
        if (!current) return;

        current.listeners.delete(listener);
        if (current.listeners.size === 0) {
            if (store.dispatch === current.wrappedDispatch) {
                store.dispatch = current.originalDispatch;
            }
            dispatchInterceptions.delete(store);
        }
    };
}

/** Returns the appropriate RxJS flattening operator. */
function getFlattenOperator(concurrency: EffectConcurrency) {
    switch (concurrency) {
        case 'merge': return mergeMap;
        case 'exhaust': return exhaustMap;
        case 'concat': return concatMap;
        case 'switch':
        default: return switchMap;
    }
}
