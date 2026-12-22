/**
 * angular-redux3
 */

import { ReducerService } from './reducer.service';
import { ACTION_KEY } from '../interfaces/fractal.interface';

/**
 * angular-redux3 types
 */

import type { Middleware } from '@angular-redux3/store';

let reducerService: ReducerService;

beforeEach(() => {
    // Create a new instance of the ReducerService class before each test
    reducerService = ReducerService.getInstance();
});

describe('getInstance', () => {
    test('should return the same instance of the ReducerService class', () => {
        const instance1 = ReducerService.getInstance();
        const instance2 = ReducerService.getInstance();
        expect(instance1).toBe(instance2);
    });
});

describe('composeReducers', () => {
    test('should return a new reducer function that applies the middleware chain to the root reducer', () => {
        // Define a root reducer and middleware functions
        const rootReducer = (state: any) => state;
        const middleware1 = (state: any, action: any, next: any) => next(state);
        const middleware2 = (state: any, action: any, next: any) => next(state);

        // Compose the reducers and middleware functions
        const composedReducer = reducerService.composeReducers(rootReducer, [ middleware1, middleware2 ]);

        // Assert that the composed reducer returns the expected value
        const state = { foo: 'bar' };
        const action = { type: 'TEST_ACTION' };
        expect(composedReducer(state, action)).toEqual(state);
    });
});

describe('replaceReducer', () => {
    test('should replace the root reducer with a new reducer function', () => {
        const nextReducer = (state: any) => state;

        reducerService.replaceReducer(nextReducer);

        expect(reducerService['rootReducer']).toEqual(nextReducer);
    });
});

describe('executeMiddlewareChain', () => {
    test('should return the state when no middleware functions to execute', () => {
        const state = {};
        const action = { type: 'TEST_ACTION' };
        const middlewareList: Middleware[] = [];

        const newState = (reducerService as any).executeMiddlewareChain(state, action, middlewareList);

        expect(newState).toBe(state);
    });

    test('should execute the middleware chain for the current action and return the new state', () => {
        // Define a state and action object
        const state = { foo: 'bar' };
        const action = { type: 'TEST_ACTION' };

        // Define middleware functions
        const middleware1 = jest.fn((state: any, action: any, next: any) => next(state));
        const middleware2 = jest.fn((state: any, action: any, next: any) => next(state));
        const middleware3 = jest.fn((state: any, action: any, next: any) => next(state));

        // Register the middleware functions with the reducer service
        const fn = reducerService.composeReducers((state: any) => state, [ middleware1, middleware2, middleware3 ]);

        // Execute the middleware chain
        fn(state, action);

        // Assert that each middleware function was called with the correct arguments
        expect(middleware1).toHaveBeenCalledWith(state, action, expect.any(Function));
        expect(middleware2).toHaveBeenCalledWith(state, action, expect.any(Function));
        expect(middleware3).toHaveBeenCalledWith(state, action, expect.any(Function));
    });

    test('should return the state if there are no middleware functions to execute', () => {
        // Define a state and action object
        const state = { foo: 'bar' };
        const action = { type: 'TEST_ACTION' };

        // Define a root reducer that simply returns the state
        const rootReducer = (state: any) => state;

        // Compose the reducers and middleware functions
        const composedReducer = reducerService.composeReducers(rootReducer, []);

        // Execute the middleware chain
        const newState = composedReducer(state, action);

        // Assert that the new state is the same as the original state
        expect(newState).toEqual(state);
    });

    test('should run the complete downstream chain each time middleware calls next', () => {
        const downstream = jest.fn((state: any, action: any, next: any) => next(state, action));
        const rootReducer = jest.fn((state: any) => state);
        const middleware = (_state: any, action: any, next: any) => {
            next(_state, action);
            return next(_state, action);
        };
        const composedReducer = reducerService.composeReducers(rootReducer, [middleware, downstream]);

        composedReducer({}, { type: 'TWICE' });

        expect(downstream).toHaveBeenCalledTimes(2);
        expect(rootReducer).toHaveBeenCalledTimes(2);
    });
});

describe('produce', () => {
    test('should produce a new state object based on the given base state object and an action object', () => {
        const state = {
            prop1: {},
            prop2: {},
        };
        const action = {};
        const producer = (state: any) => state;
        const newState = (reducerService as any).produce(state, action, producer);

        expect(newState).toEqual(state);
    });

    test('should finalize the draft after modifications have been made', () => {
        const state = {
            counter: 0,
            items: [ 'apple', 'banana', 'orange' ]
        };

        const incrementCounter = (state: any) => {
            state.counter += 1;
        };

        const newState = (reducerService as any).produce(state, {}, incrementCounter);

        expect(newState.counter).toBe(1);
        expect(newState.items).toEqual([ 'apple', 'banana', 'orange' ]);
    });

    test('should not modify the original state object', () => {
        const state = {
            counter: 0,
            items: [ 'apple', 'banana', 'orange' ]
        };

        const incrementCounter = (state: any) => {
            state.counter += 1;
        };

        (reducerService as any).produce(state, {}, incrementCounter);

        expect(state.counter).toBe(0);
        expect(state.items).toEqual([ 'apple', 'banana', 'orange' ]);
    });

    test('should not use proxy if state is not an object', () => {
        const action = { type: 'SOME_ACTION' };
        const producer = jest.fn((state: any) => state);
        const produce = (reducerService as any).produce;

        expect(produce(<any>'not an object', action, producer)).toBe('not an object');
        expect(producer).toHaveBeenCalledWith('not an object', action);
    });

    test.each([null, false, 0, ''])('should honor falsy replacement state %p', (replacementState) => {
        const state = { value: 'previous' };
        const nextState = (reducerService as any).produce(
            state,
            {},
            () => replacementState,
        );

        expect(nextState).toBe(replacementState);
    });

    test('should update array and object length properties', () => {
        const state = { items: [1, 2, 3], length: 3 };
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            draft.items.length = 1;
            draft.length = 1;
        });

        expect(nextState.items).toEqual([1]);
        expect(nextState.length).toBe(1);
        expect(state.items).toEqual([1, 2, 3]);
        expect(state.length).toBe(3);
    });

    test('should track root and nested property deletions without changing the base state', () => {
        const state = { remove: true, nested: { remove: true, keep: true } };
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            delete draft.remove;
            delete draft.nested.remove;
        });

        expect(nextState).toEqual({ nested: { keep: true } });
        expect(state).toEqual({ remove: true, nested: { remove: true, keep: true } });
    });

    test('should track properties defined on root and nested drafts', () => {
        const state = { nested: {} };
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            Object.defineProperty(draft, 'rootValue', {
                value: 1,
                enumerable: true,
                configurable: true,
                writable: true,
            });
            Object.defineProperty(draft.nested, 'nestedValue', {
                value: 2,
                enumerable: true,
                configurable: true,
                writable: true,
            });
        });

        expect(nextState).toEqual({ rootValue: 1, nested: { nestedValue: 2 } });
        expect(state).toEqual({ nested: {} });
    });

    test('should update frozen input state without mutating it', () => {
        const state = Object.freeze({
            count: 0,
            nested: Object.freeze({ count: 0 }),
        });
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            draft.count++;
            draft.nested.count++;
        });

        expect(nextState).toEqual({ count: 1, nested: { count: 1 } });
        expect(state).toEqual({ count: 0, nested: { count: 0 } });
    });

    test('should draft mutations to Map, Set, Date, and typed arrays', () => {
        const state = {
            map: new Map([['before', 1]]),
            set: new Set(['before']),
            date: new Date(0),
            values: new Uint8Array([1, 2]),
            buffer: new ArrayBuffer(2),
        };
        new Uint8Array(state.buffer)[0] = 1;
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            draft.map.set('after', 2);
            draft.set.add('after');
            draft.date.setTime(1);
            draft.values[0] = 9;
            new Uint8Array(draft.buffer)[0] = 9;
        });

        expect(nextState.map).toEqual(new Map([['before', 1], ['after', 2]]));
        expect(nextState.set).toEqual(new Set(['before', 'after']));
        expect(nextState.date.getTime()).toBe(1);
        expect(nextState.values).toEqual(new Uint8Array([9, 2]));
        expect(new Uint8Array(nextState.buffer)).toEqual(new Uint8Array([9, 0]));
        expect(state.map).toEqual(new Map([['before', 1]]));
        expect(state.set).toEqual(new Set(['before']));
        expect(state.date.getTime()).toBe(0);
        expect(state.values).toEqual(new Uint8Array([1, 2]));
        expect(new Uint8Array(state.buffer)).toEqual(new Uint8Array([1, 0]));
    });

    test('should propagate changes to objects stored in Maps and Sets', () => {
        const mapValue = { count: 0 };
        const setValue = { count: 0 };
        const state = {
            map: new Map([['value', mapValue]]),
            set: new Set([setValue]),
        };
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            for (const value of draft.map.values()) {
                value.count++;
            }
            for (const value of draft.set) {
                value.count++;
            }
        });

        expect(nextState.map.get('value')).toEqual({ count: 1 });
        expect(Array.from(nextState.set)).toEqual([{ count: 1 }]);
        expect(mapValue.count).toBe(0);
        expect(setValue.count).toBe(0);
    });

    test('should reject WeakMap and WeakSet mutations instead of mutating the base state', () => {
        const key = {};
        const state = { map: new WeakMap([[key, 1]]), set: new WeakSet() };

        expect(() => (reducerService as any).produce(state, {}, (draft: any) => {
            draft.map.set(key, 2);
        })).toThrow('WeakMap and WeakSet mutations are not supported');
        expect(() => (reducerService as any).produce(state, {}, (draft: any) => {
            draft.set.add(key);
        })).toThrow('WeakMap and WeakSet mutations are not supported');
        expect(state.map.get(key)).toBe(1);
    });

    test('should preserve cycles and avoid recursively traversing the base graph', () => {
        const state: any = { count: 0 };
        state.self = state;
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            draft.count++;
        });

        expect(nextState.count).toBe(1);
        expect(nextState.self).toBe(nextState);
        expect(state.count).toBe(0);
    });

    test('should preserve custom object prototypes while drafting', () => {
        class Counter {
            constructor(public value: number) {}

            doubled(): number {
                return this.value * 2;
            }
        }

        const state = { counter: new Counter(1) };
        const nextState = (reducerService as any).produce(state, {}, (draft: any) => {
            draft.counter.value++;
        });

        expect(nextState.counter).toBeInstanceOf(Counter);
        expect(nextState.counter.value).toBe(2);
        expect(nextState.counter.doubled()).toBe(4);
        expect(state.counter.value).toBe(1);
    });
});

describe('Immutable state created by js proxy', () => {
    let state: any;

    beforeEach(() => {
        state = {
            loc: 'US',
            level1: {
                level2: {
                    name: 'test',
                },
            },
            categoriesGroups: [
                {
                    type: 'test',
                    visible: true,
                    categories: [{ name: 'phone' }],
                },
                {
                    type: 'number',
                    visible: true,
                    categories: [{ name: 'phone' }],
                },
            ],
        };
    });

    test('creates new state with js proxy', () => {
        const rootReducer = reducerService.composeReducers((state, action) => {
            state.loc += action['payload'];
            state.level1.level2.name = 'test new name';
        });
        const newState = rootReducer(state, { type: 'test', payload: 'test' });

        expect(newState).toEqual(expect.objectContaining({
            loc: expect.any(String),
            level1: expect.objectContaining({
                level2: expect.objectContaining({
                    name: 'test new name',
                }),
            }),
        }));
        expect(newState._isProxy).toBeUndefined();
    });

    test('creates new state by js proxy with return state', () => {
        const rootReducer = reducerService.composeReducers((state, action) => {
            state.loc = action['payload'];

            return state;
        });
        const newState = rootReducer(state, { type: 'test', payload: 'test' });

        expect(newState).toEqual(expect.objectContaining({
            loc: 'test',
        }));
        expect(newState._isProxy).toBeUndefined();
    });

    test('removes js proxy on spread operator', () => {
        const rootReducer = reducerService.composeReducers((state) => {
            const copyState = { ...state };
            copyState.level1.level2.name = 'test new name';

            return copyState;
        });
        const newState = rootReducer(state, { type: 'test', payload: 'test' });

        expect(newState).toEqual(expect.objectContaining({
            level1: expect.objectContaining({
                level2: expect.objectContaining({
                    name: 'test new name',
                }),
            }),
        }));
        expect(newState.level1._isProxy).toBeUndefined();
    });

    test('Should create new state old way.', () => {
        const rootReducer = reducerService.composeReducers((state: any) => {
            const copyState = { ...state };
            copyState.level1 = { ...copyState.level1 };
            copyState.level1.name = 'test';

            return copyState;
        });

        const newState = rootReducer(state, { type: 'test', payload: 'test' });

        expect(state).not.toStrictEqual(newState);
        expect(state.level1.name).toStrictEqual(undefined);
        expect(newState.level1.name).toStrictEqual('test');
        expect(newState.level1._isProxy).toBe(undefined);
    });
});

describe('Complex nested object with js proxy', () => {
    test('Should create new state with complex nested object by js proxy with return state.', () => {
        const state = {
            startDate: new Date(),
            timestamp: null,
            users: [
                {
                    name: 'John',
                    age: 28,
                    address: {
                        street: '123 Main St',
                        city: 'Any-town',
                        state: 'CA',
                        zip: '12345'
                    }
                },
                {
                    name: 'Jane',
                    age: 32,
                    address: {
                        street: '456 Oak St',
                        city: 'Other-town',
                        state: 'CA',
                        zip: '67890'
                    }
                }
            ]
        };

        const rootReducer = reducerService.composeReducers((state, action) => {
            state.timestamp = state.startDate.getTime();
            const users = state.users;
            const index = users.findIndex((user: any) => user.name === action['payload'].name);

            if (index >= 0) {
                const user = users[index];
                user.address = { ...user.address, ...action['payload'].address };
            }

            return state;
        });

        const newState = rootReducer(state, {
            type: 'UPDATE_USER_ADDRESS',
            payload: {
                name: 'John',
                address: {
                    city: 'New-town'
                }
            }
        });

        expect(newState).not.toBe(state);
        expect(newState.users[0].address.city).toBe('New-town');
        expect(newState.users[0]._isProxy).toBeUndefined();
    });
});

describe('Handle object types without creating proxy', () => {
    test('Should reduce state when calling operations on Date instances', () => {
        const state = {
            startDate: new Date(),
            timestamp: null,
        };

        const rootReducer = reducerService.composeReducers((state, _action) => {
            state.timestamp = state.startDate.getTime();

            return state;
        });

        const newState = rootReducer(state, {
            type: 'SOME_ACTION',
        });

        expect(newState).not.toBe(state);
        expect(newState.startDate._isProxy).toBeUndefined();
        expect(newState.timestamp._isProxy).toBeUndefined();
    });
});

describe('hashSignature', () => {
    test('should generate correct hash for input string', () => {
        const inputString = 'test string';
        const expectedHash = -1334601185; // expected hash for "test string"

        const result = reducerService.hashSignature(inputString);

        expect(result).toEqual(expectedHash);
    });

    test('should generate correct hash for empty string', () => {
        const inputString = '';
        const expectedHash = 0;

        const result = reducerService.hashSignature(inputString);

        expect(result).toEqual(expectedHash);
    });
});

describe('registerSubReducer', () => {
    test('should add a reducer to the map if it does not exist', () => {
        const reducer = (state: any) => state;
        reducerService.registerSubReducer(12345, reducer);

        expect(reducerService['mapSubReducers'][12345]).toEqual(reducer);
    });

    test('should not add a reducer to the map if it already exists', () => {
        const reducer1 = (state: any) => state;
        const reducer2 = (state: any) => state;
        reducerService.registerSubReducer(123456, reducer1);
        reducerService.registerSubReducer(123456, reducer2);

        expect(reducerService['mapSubReducers'][123456]).toEqual(reducer1);
    });

    test('should do nothing if the sub-reducer does not exist', () => {
        (reducerService as any).map = {
            12345: (state: any) => state,
            123456: (state: any) => state,
        };

        reducerService.replaceSubReducer(789, () => ({ foo: 'bar' }));

        expect(reducerService['mapSubReducers']['789']).toBeUndefined();
    });

    test('should replace the sub-reducer with the given hash key', () => {
        const hashReducer = 1;
        const nextLocalReducer = jest.fn();

        // Adding a mock reducer to the map
        reducerService['mapSubReducers'][hashReducer] = jest.fn();

        // Replacing the reducer with the given hash key
        reducerService.replaceSubReducer(hashReducer, nextLocalReducer);

        // Expect the reducer to be replaced
        expect(reducerService['mapSubReducers'][hashReducer]).toBe(nextLocalReducer);
    });
});

describe('subStoreRootReducer', () => {
    const initialState = {
        foo: {
            bar: {
                test: 42,
            },
        },
    };

    const action = {
        type: 'SOME_ACTION',
        payload: 'name',
        [ACTION_KEY]: {
            hash: 1234,
            path: [ 'foo', 'bar' ],
        },
    };

    const next = jest.fn((state: any) => state);

    test('should update state correctly for a matching action', () => {
        const localReducer = jest.fn((state, action) => {
            return {
                test: {
                    baz: action.payload
                }
            };
        });

        reducerService.registerSubReducer(1234, localReducer);
        const state = (reducerService as any).subStoreRootReducer(initialState, action, next);

        expect(state).toEqual({
            foo: {
                bar: {
                    test: { baz: 'name' },
                },
            },
        });

        expect(localReducer).toHaveBeenCalledWith(initialState.foo.bar, action);
    });

    test('should update state correctly for initial state with null value', () => {
        const testState = {
            foo: {
                bar: {
                    test: null,
                },
            },
        };
        const localReducer = jest.fn((state, action) => {
            return {
                test: {
                    baz: action.payload
                }
            };
        });

        reducerService.registerSubReducer(1234, localReducer);
        const state = (reducerService as any).subStoreRootReducer(testState, action, next);

        expect(state).toEqual({
            foo: {
                bar: {
                    test: { baz: 'name' },
                },
            },
        });
    });

    test('should not update state for a non-matching action', () => {
        const state = (reducerService as any).subStoreRootReducer(initialState, { type: 'OTHER_ACTION' }, next);

        expect(state).toEqual(initialState);
        expect(next).toHaveBeenCalledWith(initialState, { type: 'OTHER_ACTION' });
    });
});
