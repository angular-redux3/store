import { AnyAction, Reducer } from 'redux';

import { NgRedux } from '../../services/ng-redux.service';
import { createAsyncAction } from '../../typed/async-action';

interface TestState {
    types: string[];
}

function createStore(): NgRedux<TestState> {
    const initialState: TestState = { types: [] };
    const reducer: Reducer<TestState, AnyAction> = (state = initialState, action) =>
        action.type.startsWith('@@redux/') ? state : { types: [...state.types, action.type] };
    const store = new NgRedux<TestState>();
    store.configureStore(reducer, initialState);
    return store;
}

describe('createAsyncAction', () => {
    test('dispatches the typed pending and fulfilled lifecycle', async () => {
        const store = createStore();
        const operation = createAsyncAction('user/load', async id => ({ id }), {
            requestIdFactory: () => 'request-1',
        });

        const request = operation.run(store, 'user-1');
        await expect(request.promise).resolves.toEqual({ id: 'user-1' });

        expect(request.requestId).toBe('request-1');
        expect(store.getState().types).toEqual(['user/load/pending', 'user/load/fulfilled']);
    });

    test('dispatches rejected and preserves the executor error', async () => {
        const store = createStore();
        const failure = new Error('network');
        const operation = createAsyncAction('user/load', () => Promise.reject(failure));

        await expect(operation.run(store, 'user-1').promise).rejects.toBe(failure);
        expect(store.getState().types).toEqual(['user/load/pending', 'user/load/rejected']);
    });

    test('latestOnly aborts the previous request and suppresses its stale lifecycle action', async () => {
        const store = createStore();
        const resolvers: Array<(value: string) => void> = [];
        const operation = createAsyncAction(
            'search',
            (_query, { signal }) => new Promise<string>(resolve => {
                signal.addEventListener('abort', () => undefined);
                resolvers.push(resolve);
            }),
            { latestOnly: true },
        );

        const first = operation.run(store, 'first');
        const firstResult = first.promise.catch(error => error);
        const second = operation.run(store, 'second');
        await Promise.resolve();
        await Promise.resolve();

        expect(resolvers).toHaveLength(2);
        expect(await firstResult).toMatchObject({ name: 'AbortError' });
        resolvers[0]('stale');
        resolvers[1]('current');

        await expect(second.promise).resolves.toBe('current');
        expect(store.getState().types).toEqual([
            'search/pending',
            'search/pending',
            'search/fulfilled',
        ]);
    });

    test('cancel aborts a pending request even if its executor does not settle', async () => {
        const store = createStore();
        const operation = createAsyncAction('slow', () => new Promise<string>(() => undefined));
        const request = operation.run(store, 'arg');
        const result = request.promise.catch(error => error);
        request.cancel();

        expect(await result).toMatchObject({ name: 'AbortError' });
        expect(store.getState().types).toEqual(['slow/pending', 'slow/rejected']);
    });
});
