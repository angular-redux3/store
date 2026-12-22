import { AnyAction, Reducer } from 'redux';

import { NgRedux } from '../../services/ng-redux.service';
import { persistStore, restorePersistedState, StateStorage } from '../../persistence/persist-state';

interface TestState {
    count: number;
    theme: string;
}

class MemoryStorage implements StateStorage {
    values = new Map<string, string>();

    getItem(key: string): string | null {
        return this.values.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this.values.set(key, value);
    }
}

describe('persisted state', () => {
    test('restores selected state and applies a versioned migration', () => {
        const storage = new MemoryStorage();
        storage.setItem('app', JSON.stringify({ version: 1, state: { mode: 'dark' } }));

        const restored = restorePersistedState<TestState, { theme: string }>(
            { count: 0, theme: 'light' },
            {
                key: 'app',
                version: 2,
                storage,
                migrate: state => ({ theme: (state as { mode: string }).mode }),
            },
        );

        expect(restored).toEqual({ count: 0, theme: 'dark' });
    });

    test('returns initial state without a storage adapter and rejects missing migrations', () => {
        const initial = { count: 0, theme: 'light' };
        expect(restorePersistedState(initial, { key: 'app', version: 1 })).toBe(initial);

        const storage = new MemoryStorage();
        storage.setItem('app', JSON.stringify({ version: 0, state: initial }));
        expect(() => restorePersistedState(initial, { key: 'app', version: 1, storage }))
            .toThrow('requires a migration');
    });

    test('persists selected state on initialization and subsequent updates, then unsubscribes', () => {
        const storage = new MemoryStorage();
        const initialState: TestState = { count: 0, theme: 'light' };
        const reducer: Reducer<TestState, AnyAction> = (state = initialState, action) =>
            action.type === 'INCREMENT' ? { ...state, count: state.count + 1 } : state;
        const store = new NgRedux<TestState>();
        store.configureStore(reducer, initialState);

        const stop = persistStore(store, {
            key: 'app',
            version: 3,
            storage,
            select: state => ({ count: state.count }),
        });
        expect(JSON.parse(storage.getItem('app')!).state).toEqual({ count: 0 });

        store.dispatch({ type: 'INCREMENT' });
        expect(JSON.parse(storage.getItem('app')!).state).toEqual({ count: 1 });

        stop();
        store.dispatch({ type: 'INCREMENT' });
        expect(JSON.parse(storage.getItem('app')!).state).toEqual({ count: 1 });
    });
});
