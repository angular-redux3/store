/**
 * Import third-party types
 */

import type {AnyAction, Reducer} from 'redux';

/**
 * angular-redux3
 */

import {ACTION_KEY} from '../interfaces/fractal.interface';
import {get, set} from '../components/object.component';
import { conditionalFreeze } from '../utils/deep-freeze';

/**
 * angular-redux3 types
 */

import type {Middleware, NextMiddleware} from '../interfaces/reducer.interface';

interface DraftParent {
    update(value: any): void;
}

interface DraftState {
    base: any;
    copy: any;
    modified: boolean;
    proxy: any;
    parents: Set<DraftParent['update']>;
    children: Map<any, DraftState>;
}

function cloneDraftValue(value: any): any {
    if (Array.isArray(value)) {
        return value.slice();
    }

    if (value instanceof Map) {
        return new Map(value);
    }

    if (value instanceof Set) {
        return new Set(value);
    }

    if (value instanceof Date) {
        return new Date(value.getTime());
    }

    if (value instanceof RegExp) {
        const copy = new RegExp(value.source, value.flags);
        copy.lastIndex = value.lastIndex;
        return copy;
    }

    if (value instanceof ArrayBuffer) {
        return value.slice(0);
    }

    if (typeof SharedArrayBuffer !== 'undefined' && value instanceof SharedArrayBuffer) {
        const copy = new SharedArrayBuffer(value.byteLength);
        new Uint8Array(copy).set(new Uint8Array(value));
        return copy;
    }

    if (ArrayBuffer.isView(value)) {
        if (value instanceof DataView) {
            const buffer = value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
            return new DataView(buffer);
        }

        return Reflect.construct(value.constructor, [value]);
    }

    if (value instanceof WeakMap || value instanceof WeakSet) {
        return value;
    }

    return Object.assign(Object.create(Object.getPrototypeOf(value)), value);
}

function isDraftable(value: any): value is object {
    return value !== null
        && typeof value === 'object'
        && !(value instanceof Promise);
}

/**
 * Service class for composing reducers and applying middleware to them.
 *
 * @example
 * ```typescript
 *
 * @Action
 * isLogin(state: Auth, action: AnyAction) {
 *     state.isLoggedIn = true;
 * }
 *
 * // or
 *
 * @Action
 * isLogin(state: Auth, action: AnyAction) {
 *     state.isLoggedIn = true;
 *
 *     return state;
 * }
 *
 * //old-way
 * export function authReducer(state: Auth, action: AnyAction): Auth {
 *     const newState = { ...state };
 *     switch (action.type) {
 *         case IS_LOGIN:
 *              return { isLoggedIn: !state.isLoggedIn };
 *     }
 *
 *     return state;
 * }
 * ```
 */

export class ReducerService {
    /**
     * The single instance of the `ReducerService` class.
     * @hidden
     */

    private static instance: ReducerService;

    /**
     * Holding current root reducer
     * @private
     */

    private rootReducer: Reducer;

    /**
     * A map of local reducers indexed by their substore registry IDs.
     *
     * @private
     * @type {Object.<string, Reducer>}
     */

    private readonly mapSubReducers: {
        [id: string]: Reducer
    } = {};

    /**
     * Returns the single instance of the `Singleton` class.
     * If the instance has not yet been created, a new instance is created and returned.
     *
     * @returns {ReducerService} The single instance of the `Singleton` class
     */

    static getInstance(): ReducerService {
        if (!ReducerService.instance) {
            ReducerService.instance = new ReducerService();
        }

        return ReducerService.instance;
    }

    /**
     * Resets the singleton instance.
     * Useful in testing to ensure a clean state between test suites.
     *
     * @returns {void}
     */

    static reset(): void {
        ReducerService.instance = undefined as any;
    }

    /**
     * Composes multiple reducers into a single reducer function and applies middleware to it.
     *
     * @param {Reducer} rootReducer - The root reducer function to compose.
     * @param {Middleware[]} [middlewares=[]] - An array of middleware functions to apply.
     * @returns {Reducer} - A new reducer function that applies the middleware chain to the root reducer.
     */

    composeReducers(rootReducer: Reducer, middlewares: Middleware[] = []): Reducer {
        this.rootReducer = rootReducer;

        const middlewareList = middlewares.concat([
            this.subStoreRootReducer.bind(this),
            (state: any, action: AnyAction) => {
                return this.produce(state, action, this.rootReducer);
            }
        ]);

        return (state: any, action: AnyAction): any => {
            return this.executeMiddlewareChain(state, action, middlewareList);
        };
    }

    /**
     * Replaces the root reducer function with a new reducer function.
     *
     * @param {Reducer} nextReducer - The new root reducer function to use.
     * @returns {void}
     */

    replaceReducer(nextReducer: Reducer): void {
        this.rootReducer = nextReducer;
    }

    /**
     * Calculates the hash signature of the given string using the djb2 algorithm.
     *
     * @param {string} string - The string to calculate the hash signature of.
     * @returns {number} - The calculated hash signature.
     */

    hashSignature(string: string): number {
        let hash = 0;
        let index = string.length;

        while (index > 0) {
            hash = (hash << 5) - hash + string.charCodeAt(--index) | 0;
        }

        return hash;
    }

    /**
     * Registers a local sub reducer under the specified registry ID.
     * If a reducer is already registered under the same ID, the new reducer is not added.
     *
     * @param {number} hashReducer - The registry ID of the reducer to be registered.
     * @param {Reducer} localReducer - The local reducer to be registered.
     * @returns {void}
     */

    registerSubReducer(
        hashReducer: number,
        localReducer: Reducer
    ): void {
        const existingFractalReducer = this.mapSubReducers[hashReducer];

        if (!existingFractalReducer) {
            this.mapSubReducers[hashReducer] = localReducer;
        }
    }

    /**
     * Replaces a registered sub-reducer with a new one based on its registry ID.
     *
     * @param {number} hashReducer - The registry ID of the registered sub-reducer.
     * @param {Reducer} nextLocalReducer - The new sub-reducer to replace the existing one.
     * @returns {void}
     */

    replaceSubReducer(
        hashReducer: number,
        nextLocalReducer: Reducer
    ): void {
        if (this.mapSubReducers[hashReducer]) {
            this.mapSubReducers[hashReducer] = nextLocalReducer;
        }
    }

    /**
     * Unregisters a sub-reducer by its registry ID.
     * This allows sub-reducers to be cleaned up when components/modules are destroyed,
     * preventing memory leaks in long-running applications.
     *
     * @param {number} hashReducer - The registry ID of the sub-reducer to unregister.
     * @returns {boolean} Whether the sub-reducer was found and removed.
     */

    unregisterSubReducer(hashReducer: number): boolean {
        if (this.mapSubReducers[hashReducer]) {
            delete this.mapSubReducers[hashReducer];
            return true;
        }
        return false;
    }

    /**
     * Returns the count of currently registered sub-reducers.
     * Useful for debugging and monitoring.
     *
     * @returns {number} The number of registered sub-reducers.
     */

    getSubReducerCount(): number {
        return Object.keys(this.mapSubReducers).length;
    }

    /**
     * The root reducer function for sub-stores.
     *
     * @private
     * @param {any} state - The current state of the sub-store.
     * @param {AnyAction} action - The current action dispatched to the sub-store.
     * @param {NextMiddleware} next - The next middleware to call.
     * @returns {void} If the sub-store state is not changed. If the sub-store state is changed, return the new state.
     */

    private subStoreRootReducer(state: any, action: AnyAction, next: NextMiddleware): AnyAction {
        const fractalKey = action[ACTION_KEY];

        if (fractalKey) {
            const fractalPath = fractalKey.path;
            const localReducer = this.mapSubReducers[fractalKey.hash];

            if (fractalPath && localReducer) {
                const fractalState = get(state, fractalPath);
                const newState = this.produce(fractalState, action, localReducer);

                if (newState !== fractalState) {
                    return set(state, fractalPath, newState);
                }
            }
        }

        return next(state, action);
    }

    /**
     * Executes the middleware chain for the current action and returns the new state.
     *
     * @private
     * @param {any} state - The current state of the store.
     * @param {AnyAction} action - The current action being dispatched.
     * @param {Middleware[]} middlewareList - An array of middlewares registered with the store.
     * @returns {any} - The new state of the store after executing the middleware chain.
     */

    private executeMiddlewareChain(state: any, action: AnyAction, middlewareList: Middleware[]): any {
        const invoke = (index: number, currentState: any, currentAction: AnyAction): any => {
            const middleware = middlewareList[index];

            if (!middleware) {
                return currentState;
            }

            const next: NextMiddleware = (nextState, nextAction) => invoke(
                index + 1,
                nextState,
                nextAction === undefined ? currentAction : nextAction,
            );

            return middleware(currentState, currentAction, next);
        }

        return invoke(0, state, action);
    }

    /**
     * Produces a new state object based on the given base state object and an action object.
     * Uses copy-on-write drafts so reducer mutations never modify the previous state.
     *
     * @private
     * @template State The type of the state object.
     * @param {any} state The base state object to be modified.
     * @param {any} action The action object to be applied to the state.
     * @param {Reducer} reducer The reducer function that applies the action to the draft state.
     * @returns {any} The resulting state after modifications have been made.
     */

    private produce<State extends object>(state: State, action: any, reducer: Reducer): any {
        if (!isDraftable(state)) {
            const result = reducer(state, action);
            return conditionalFreeze(result === undefined ? state : result);
        }

        const draftsByBase = new WeakMap<object, DraftState>();
        const draftsByProxy = new WeakMap<object, DraftState>();

        const markChanged = (draft: DraftState): void => {
            if (draft.modified) {
                return;
            }

            draft.modified = true;
            for (const parentUpdate of draft.parents) {
                parentUpdate(draft.copy);
            }
        };

        const unwrap = (value: any): any => {
            const draft = isDraftable(value) ? draftsByProxy.get(value) : undefined;
            return draft ? (draft.modified ? draft.copy : draft.base) : value;
        };

        const registerChild = (
            parent: DraftState,
            key: any,
            value: any,
            updateParent: (copy: any, nextValue: any) => void = (copy, nextValue) => {
                Reflect.set(copy, key, nextValue, copy);
            },
        ): any => {
            if (!isDraftable(value)) {
                return value;
            }

            let child = parent.children.get(key);
            if (!child || (child.base !== value && child.copy !== value)) {
                child = draftsByBase.get(value);
                if (!child) {
                    child = createDraft(value);
                }

                child.parents.add(nextValue => {
                    markChanged(parent);
                    updateParent(parent.copy, nextValue);
                });
                parent.children.set(key, child);
            }

            return child.proxy;
        };

        const createDraft = (base: any): DraftState => {
            const draft: DraftState = {
                base,
                copy: cloneDraftValue(base),
                modified: false,
                proxy: undefined,
                parents: new Set(),
                children: new Map(),
            };
            draftsByBase.set(base, draft);

            const setValue = (target: any, prop: PropertyKey, value: any): boolean => {
                const nextValue = unwrap(value);
                const currentValue = target[prop];
                const currentDraft = isDraftable(currentValue) ? draftsByProxy.get(currentValue) : undefined;

                if (currentValue === value || (currentDraft && currentDraft.base === nextValue) || currentValue === nextValue) {
                    return true;
                }

                markChanged(draft);
                draft.children.delete(prop);
                return Reflect.set(target, prop, nextValue, target);
            };

            const deleteValue = (target: any, prop: PropertyKey): boolean => {
                if (!Object.prototype.hasOwnProperty.call(target, prop)) {
                    return true;
                }

                markChanged(draft);
                draft.children.delete(prop);
                return Reflect.deleteProperty(target, prop);
            };

            const defineValue = (target: any, prop: PropertyKey, descriptor: PropertyDescriptor): boolean => {
                markChanged(draft);
                draft.children.delete(prop);
                const nextDescriptor = { ...descriptor };
                if ('value' in nextDescriptor) {
                    nextDescriptor.value = unwrap(nextDescriptor.value);
                }
                return Reflect.defineProperty(target, prop, nextDescriptor);
            };

            if (base instanceof Map) {
                draft.proxy = new Proxy(draft.copy, {
                    get: (target, prop) => {
                        if (prop === 'size') return target.size;
                        if (prop === 'get') {
                            return (key: any) => registerChild(draft, key, target.get(key), (copy, value) => copy.set(key, value));
                        }
                        if (prop === 'set') {
                            return (key: any, value: any) => {
                                const nextValue = unwrap(value);
                                if (target.has(key) && target.get(key) === nextValue) return draft.proxy;
                                markChanged(draft);
                                draft.children.delete(key);
                                target.set(key, nextValue);
                                return draft.proxy;
                            };
                        }
                        if (prop === 'delete') {
                            return (key: any) => {
                                if (!target.has(key)) return false;
                                markChanged(draft);
                                draft.children.delete(key);
                                return target.delete(key);
                            };
                        }
                        if (prop === 'clear') {
                            return () => {
                                if (target.size) {
                                    markChanged(draft);
                                    draft.children.clear();
                                    target.clear();
                                }
                            };
                        }
                        if (prop === 'forEach') {
                            return (callback: Function, thisArg?: any) => target.forEach((value: any, key: any) => {
                                callback.call(thisArg, registerChild(draft, key, value, (copy, next) => copy.set(key, next)), key, draft.proxy);
                            });
                        }
                        if (prop === Symbol.iterator || prop === 'entries' || prop === 'values') {
                            return () => {
                                const iterator = target.entries();
                                return {
                                    next: () => {
                                        const result = iterator.next();
                                        if (result.done) return result;
                                        const [key, value] = result.value;
                                        const child = registerChild(draft, key, value, (copy, next) => copy.set(key, next));
                                        return {
                                            done: false,
                                            value: prop === 'values' ? child : [key, child],
                                        };
                                    },
                                    [Symbol.iterator]() { return this; },
                                };
                            };
                        }
                        const value = Reflect.get(target, prop, target);
                        return typeof value === 'function' ? value.bind(target) : value;
                    },
                    set: (target, prop, value) => setValue(target, prop, value),
                    deleteProperty: deleteValue,
                    defineProperty: defineValue,
                });
            } else if (base instanceof Set) {
                draft.proxy = new Proxy(draft.copy, {
                    get: (target, prop) => {
                        if (prop === 'size') return target.size;
                        if (prop === 'has') return (value: any) => target.has(unwrap(value));
                        if (prop === 'add') {
                            return (value: any) => {
                                const nextValue = unwrap(value);
                                if (target.has(nextValue)) return draft.proxy;
                                markChanged(draft);
                                target.add(nextValue);
                                return draft.proxy;
                            };
                        }
                        if (prop === 'delete') {
                            return (value: any) => {
                                const key = unwrap(value);
                                if (!target.has(key)) return false;
                                markChanged(draft);
                                draft.children.delete(key);
                                return target.delete(key);
                            };
                        }
                        if (prop === 'clear') {
                            return () => {
                                if (target.size) {
                                    markChanged(draft);
                                    draft.children.clear();
                                    target.clear();
                                }
                            };
                        }
                        if (prop === 'forEach') {
                            return (callback: Function, thisArg?: any) => Array.from(target).forEach((value: any) => {
                                const child = registerChild(draft, value, value, (copy, next) => {
                                    copy.delete(value);
                                    copy.add(next);
                                });
                                callback.call(thisArg, child, child, draft.proxy);
                            });
                        }
                        if (prop === Symbol.iterator || prop === 'values' || prop === 'keys' || prop === 'entries') {
                            return () => {
                                const values = Array.from(target.values());
                                let index = 0;
                                return {
                                    next: () => {
                                        if (index >= values.length) return { done: true, value: undefined };
                                        const value = values[index++];
                                        if (prop === 'entries') {
                                            const child = registerChild(draft, value, value, (copy, next) => {
                                                copy.delete(value);
                                                copy.add(next);
                                            });
                                            return { done: false, value: [child, child] };
                                        }
                                        return {
                                            done: false,
                                            value: registerChild(draft, value, value, (copy, next) => {
                                                copy.delete(value);
                                                copy.add(next);
                                            }),
                                        };
                                    },
                                    [Symbol.iterator]() { return this; },
                                };
                            };
                        }
                        const value = Reflect.get(target, prop, target);
                        return typeof value === 'function' ? value.bind(target) : value;
                    },
                    set: (target, prop, value) => setValue(target, prop, value),
                    deleteProperty: deleteValue,
                    defineProperty: defineValue,
                });
            } else if (base instanceof WeakMap || base instanceof WeakSet) {
                draft.proxy = new Proxy(base, {
                    get: (target, prop) => {
                        if (prop === 'set' || prop === 'add' || prop === 'delete' || prop === 'clear') {
                            return () => {
                                throw new TypeError('WeakMap and WeakSet mutations are not supported in reducer drafts; replace the value instead.');
                            };
                        }
                        const value = Reflect.get(target, prop, target);
                        return typeof value === 'function' ? value.bind(target) : value;
                    },
                    set: () => {
                        throw new TypeError('WeakMap and WeakSet mutations are not supported in reducer drafts; replace the value instead.');
                    },
                    deleteProperty: () => {
                        throw new TypeError('WeakMap and WeakSet mutations are not supported in reducer drafts; replace the value instead.');
                    },
                    defineProperty: () => {
                        throw new TypeError('WeakMap and WeakSet mutations are not supported in reducer drafts; replace the value instead.');
                    },
                });
            } else if (base instanceof Date) {
                draft.proxy = new Proxy(draft.copy, {
                    get: (target, prop) => {
                        const value = Reflect.get(target, prop, target);
                        if (typeof value !== 'function') return value;
                        if (typeof prop === 'string' && prop.startsWith('set')) {
                            return (...args: any[]) => {
                                markChanged(draft);
                                return Reflect.get(draft.copy, prop, draft.copy).apply(draft.copy, args);
                            };
                        }
                        return value.bind(target);
                    },
                    set: (target, prop, value) => setValue(target, prop, value),
                    deleteProperty: deleteValue,
                    defineProperty: defineValue,
                });
            } else if (base instanceof RegExp || ArrayBuffer.isView(base)) {
                draft.proxy = new Proxy(draft.copy, {
                    get: (target, prop) => {
                        if (prop === 'buffer') {
                            markChanged(draft);
                            return target.buffer;
                        }
                        const value = Reflect.get(target, prop, target);
                        if (typeof value !== 'function') return value;
                        if (prop === 'subarray' || prop === 'valueOf') {
                            return (...args: any[]) => {
                                markChanged(draft);
                                return Reflect.get(draft.copy, prop, draft.copy).apply(draft.copy, args);
                            };
                        }
                        const mutates = base instanceof RegExp
                            ? (prop === 'exec' || prop === 'test') && (base.global || base.sticky)
                            : ['copyWithin', 'fill', 'reverse', 'set', 'sort'].includes(String(prop))
                                || (base instanceof DataView && String(prop).startsWith('set'));
                        return (...args: any[]) => {
                            if (mutates) markChanged(draft);
                            const method = Reflect.get(draft.copy, prop, draft.copy);
                            return method.apply(draft.copy, args);
                        };
                    },
                    set: (target, prop, value) => setValue(target, prop, value),
                    deleteProperty: deleteValue,
                    defineProperty: defineValue,
                });
            } else {
                draft.proxy = new Proxy(draft.copy, {
                    get: (target, prop, receiver) => {
                        const value = Reflect.get(target, prop, receiver);
                        if (
                            value instanceof ArrayBuffer
                            || (typeof SharedArrayBuffer !== 'undefined' && value instanceof SharedArrayBuffer)
                        ) {
                            if (draft.base[prop] === value) {
                                // Typed-array constructors require a real buffer, so expose an isolated copy.
                                markChanged(draft);
                                const copy = cloneDraftValue(value);
                                Reflect.set(target, prop, copy, target);
                                draft.children.delete(prop);
                                return copy;
                            }
                        }
                        if (isDraftable(value)) {
                            return registerChild(draft, prop, value);
                        }
                        return value;
                    },
                    set: (target, prop, value) => setValue(target, prop, value),
                    deleteProperty: deleteValue,
                    defineProperty: defineValue,
                });
            }

            draftsByProxy.set(draft.proxy, draft);
            return draft;
        };

        const root = createDraft(state);

        const finalize = (draft: DraftState, finalized: WeakMap<object, any>): any => {
            if (!draft.modified) return draft.base;
            const existing = finalized.get(draft.base);
            if (existing) return existing;

            const result = draft.copy;
            finalized.set(draft.base, result);

            if (result instanceof Map) {
                for (const [key, value] of result) {
                    const child = draft.children.get(key)
                        || (isDraftable(value) ? draftsByProxy.get(value) || draftsByBase.get(value) : undefined);
                    if (child) result.set(key, finalize(child, finalized));
                }
            } else if (result instanceof Set) {
                const values = Array.from(result);
                result.clear();
                for (const value of values) {
                    const child = draft.children.get(value)
                        || Array.from(draft.children.values()).find(candidate => candidate.copy === value)
                        || (isDraftable(value) ? draftsByProxy.get(value) || draftsByBase.get(value) : undefined);
                    result.add(child ? finalize(child, finalized) : value);
                }
            } else if (!(result instanceof Date) && !(result instanceof RegExp) && !ArrayBuffer.isView(result)) {
                for (const key of Reflect.ownKeys(result)) {
                    const value = result[key];
                    const child = draft.children.get(key)
                        || (isDraftable(value) ? draftsByProxy.get(value) || draftsByBase.get(value) : undefined);
                    if (child) {
                        result[key] = finalize(child, finalized);
                    }
                }
            }

            return result;
        };

        const finalizeReturned = (value: any, finalized: WeakMap<object, any>): any => {
            if (!isDraftable(value)) return value;
            const draft = draftsByProxy.get(value) || draftsByBase.get(value);
            if (draft) return finalize(draft, finalized);

            const existing = finalized.get(value);
            if (existing) return existing;

            const copy = cloneDraftValue(value);
            finalized.set(value, copy);
            if (copy instanceof Map) {
                for (const [key, item] of copy) copy.set(key, finalizeReturned(item, finalized));
            } else if (copy instanceof Set) {
                const items = Array.from(copy, item => finalizeReturned(item, finalized));
                copy.clear();
                for (const item of items) copy.add(item);
            } else if (!(copy instanceof Date) && !(copy instanceof RegExp) && !ArrayBuffer.isView(copy)) {
                for (const key of Reflect.ownKeys(copy)) {
                    copy[key] = finalizeReturned(copy[key], finalized);
                }
            }
            return copy;
        };

        const proxyState = reducer(root.proxy, action);
        if (proxyState !== undefined && proxyState !== root.proxy) {
            return conditionalFreeze(finalizeReturned(proxyState, new WeakMap()));
        }

        return conditionalFreeze(finalize(root, new WeakMap()));
    }
}
