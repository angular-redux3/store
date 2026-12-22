import { createSelectorStub, createSpyStore, createTestStore } from '@angular-redux3/store';

import { DemoActions, initialState, rootReducer, selectCount } from './demo-state';

describe('feature demo examples', () => {
    test('test utilities create a working store and track dispatched actions', () => {
        const store = createTestStore({ reducer: rootReducer, initialState });
        store.dispatch(DemoActions.Increment());
        expect(store.selectSnapshot(selectCount)).toBe(1);

        const spy = createSpyStore({ reducer: rootReducer, initialState });
        spy.store.dispatch(DemoActions.Increment());
        expect(spy.lastAction()?.type).toBe(DemoActions.Increment.type);
        expect(spy.dispatched()).toHaveLength(1);
    });

    test('selector stubs replay the latest value to new subscribers', () => {
        const stub = createSelectorStub<number>();
        stub.next(5);

        const received: number[] = [];
        stub.subscribe(value => received.push(value));

        expect(received).toEqual([5]);
    });
});
