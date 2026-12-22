import { TestBed } from '@angular/core/testing';
import { EnvironmentInjector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { Observable } from 'rxjs';
import { AnyAction, Reducer } from 'redux';

import { ReducerService } from '../services/reducer.service';
import { NgRedux } from '../services/ng-redux.service';
import { linkedStoreSignal } from '../signals/linked-store-signal';
import { selectSignal, storeSignal } from '../signals/select-signal';

interface CounterState {
    count: number;
}

const initialState: CounterState = { count: 0 };

const reducer: Reducer<CounterState, AnyAction> = (state = initialState, action) => {
    if (action.type === 'SET_COUNT') {
        return { count: action['payload'] };
    }

    return state;
};

describe('store signals', () => {
    let store: NgRedux<CounterState>;

    beforeEach(() => {
        TestBed.configureTestingModule({});
        ReducerService.reset();
        store = new NgRedux<CounterState>();
        store.configureStore(reducer, initialState);
    });

    afterEach(() => {
        TestBed.resetTestingModule();
    });

    test('selectSignal reflects the current selection and store updates', () => {
        const count = TestBed.runInInjectionContext(() => selectSignal(store, 'count'));

        expect(count()).toBe(0);
        store.dispatch({ type: 'SET_COUNT', payload: 4 });
        expect(count()).toBe(4);
    });

    test('selectSignal applies the selector comparator', () => {
        const count = TestBed.runInInjectionContext(() =>
            selectSignal(store, 'count', (previous, next) => previous % 2 === next % 2)
        );

        store.dispatch({ type: 'SET_COUNT', payload: 2 });
        expect(count()).toBe(0);

        store.dispatch({ type: 'SET_COUNT', payload: 3 });
        expect(count()).toBe(3);
    });

    test('storeSignal resolves the store from its current injector', () => {
        const otherStore = new NgRedux<CounterState>();
        otherStore.configureStore(reducer, { count: 12 });
        const parentInjector = TestBed.inject(EnvironmentInjector);
        const scopedInjector = createEnvironmentInjector(
            [{ provide: NgRedux, useValue: otherStore }],
            parentInjector,
        );

        const count = runInInjectionContext(scopedInjector, () => storeSignal<number>('count'));

        expect(count()).toBe(12);
        scopedInjector.destroy();
    });

    test('linkedStoreSignal allows local writes and resets when the store selection changes', () => {
        const count = TestBed.runInInjectionContext(() => linkedStoreSignal(store, 'count'));

        count.set(10);
        expect(count()).toBe(10);

        store.dispatch({ type: 'SET_COUNT', payload: 1 });
        expect(count()).toBe(1);
    });

    test('selectSignal releases its source subscription when its injector is destroyed', () => {
        const teardown = jest.fn();
        const source = new Observable<number>(subscriber => {
            subscriber.next(7);
            return teardown;
        });
        jest.spyOn(store, 'select').mockReturnValue(source);

        const value = TestBed.runInInjectionContext(() => selectSignal(store, 'count'));
        expect(value()).toBe(7);

        TestBed.resetTestingModule();
        expect(teardown).toHaveBeenCalledTimes(1);
    });
});
