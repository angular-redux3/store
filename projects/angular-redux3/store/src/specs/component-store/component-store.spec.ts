/**
 * Tests for ComponentStoreSlice.
 */

import { ComponentStoreSlice } from '../../component-store/component-store';
import { NgRedux } from '../../services/ng-redux.service';
import { Reducer, AnyAction } from 'redux';
import { NgZone } from '@angular/core';

class MockNgZone extends NgZone {
    override run<T>(fn: (...args: any[]) => T): T {
        return fn() as T;
    }
}

describe('ComponentStoreSlice', () => {
    interface ISliceState {
        value: number;
        label: string;
    }

    interface IAppState {
        myComponent?: ISliceState;
        [key: string]: any;
    }

    const sliceReducer: Reducer<ISliceState, AnyAction> = (
        state = { value: 0, label: 'init' },
        action,
    ) => {
        switch (action.type) {
            case 'SET_VALUE':
                return { ...state, value: action['payload'] };
            case 'SET_LABEL':
                return { ...state, label: action['payload'] };
            default:
                return state;
        }
    };

    const rootReducer: Reducer<IAppState, AnyAction> = (state: IAppState = {}) => state;

    const mockNgZone = new MockNgZone({ enableLongStackTrace: false }) as NgZone;

    let ngRedux: NgRedux<IAppState>;

    beforeEach(() => {
        ngRedux = new NgRedux<IAppState>(mockNgZone);
        ngRedux.configureStore(rootReducer, {});
    });

    test('Should create a component slice.', () => {
        const slice = new ComponentStoreSlice<ISliceState>(
            {
                key: 'myComponent',
                reducer: sliceReducer,
                initialState: { value: 0, label: 'init' },
            },
            ngRedux,
        );

        expect(slice).toBeDefined();
    });

    test('Should initialize without requiring root reducer handling.', () => {
        const slice = new ComponentStoreSlice<ISliceState>(
            {
                key: 'myComponent',
                reducer: sliceReducer,
                initialState: { value: 0, label: 'init' },
            },
            ngRedux,
        );

        expect(slice.getState()).toEqual({ value: 0, label: 'init' });
        expect(ngRedux.getState().myComponent).toEqual({
            value: 0,
            label: 'init',
        });
    });

    test('Should select observable from slice.', () => {
        const slice = new ComponentStoreSlice<ISliceState>(
            {
                key: 'myComponent',
                reducer: sliceReducer,
                initialState: { value: 0, label: 'init' },
            },
            ngRedux,
        );

        const values: any[] = [];
        slice.select<ISliceState>().subscribe(value => {
            values.push(value);
        });

        // The slice was initialized, so getState should return initial state
        expect(slice.getState()).toEqual({ value: 0, label: 'init' });
    });

    test('Should get state from slice.', () => {
        const slice = new ComponentStoreSlice<ISliceState>(
            {
                key: 'myComponent',
                reducer: sliceReducer,
                initialState: { value: 42, label: 'test' },
            },
            ngRedux,
        );

        const state = slice.getState();

        expect(state).toEqual({ value: 42, label: 'test' });
    });

    test('Should preserve an existing falsy slice state.', () => {
        const numericStore = new NgRedux<any>(mockNgZone);
        numericStore.configureStore((state: any = {}) => state, { counter: 0 });
        const slice = new ComponentStoreSlice<number>(
            {
                key: 'counter',
                reducer: (state = 7) => state,
                initialState: 7,
            },
            numericStore,
        );

        expect(slice.getState()).toBe(0);
    });

    test('Should destroy and clean up subscriptions.', () => {
        const slice = new ComponentStoreSlice<ISliceState>(
            {
                key: 'myComponent',
                reducer: sliceReducer,
                initialState: { value: 0, label: 'init' },
            },
            ngRedux,
        );

        slice.selectSignal();
        expect(ngRedux.getReducerService().getSubReducerCount()).toBe(1);
        expect(() => slice.destroy()).not.toThrow();
        expect(ngRedux.getReducerService().getSubReducerCount()).toBe(0);
    });
});
