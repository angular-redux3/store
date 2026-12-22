import { AnyAction, Reducer } from 'redux';

import { NgRedux } from '../../services/ng-redux.service';
import { createStoreDiagnostics } from '../../diagnostics/store-diagnostics';

describe('store diagnostics', () => {
    test('reports non-serializable actions and emits reducer timing', () => {
        const diagnostics = {
            onNonSerializable: jest.fn(),
            onTiming: jest.fn(),
        };
        const initialState = { value: 0 };
        const reducer: Reducer<typeof initialState, AnyAction> = (state = initialState) => state;
        const store = new NgRedux<typeof initialState>();
        store.configureStore(reducer, initialState, [createStoreDiagnostics(diagnostics)]);

        store.dispatch({ type: 'BAD', payload: { callback: () => undefined } });

        expect(diagnostics.onNonSerializable).toHaveBeenCalledWith(
            'action',
            '$.payload.callback',
            expect.any(Object),
        );
        expect(diagnostics.onTiming).toHaveBeenCalledWith(
            expect.objectContaining({ action: expect.objectContaining({ type: 'BAD' }) }),
        );
    });

    test('reports non-serializable reducer state', () => {
        const report = jest.fn();
        const initialState = { value: 0 };
        const reducer: Reducer<typeof initialState, AnyAction> = (state = initialState, action) =>
            action.type === 'BAD_STATE' ? { value: Number.NaN } : state;
        const store = new NgRedux<typeof initialState>();
        store.configureStore(reducer, initialState, [
            createStoreDiagnostics({ checkActions: false, onNonSerializable: report }),
        ]);

        store.dispatch({ type: 'BAD_STATE' });

        expect(report).toHaveBeenCalledWith('state', '$.value', { value: Number.NaN });
    });

    test('warns about the same action object being dispatched more than once', () => {
        const duplicate = jest.fn();
        const initialState = { value: 0 };
        const reducer: Reducer<typeof initialState, AnyAction> = (state = initialState) => state;
        const store = new NgRedux<typeof initialState>();
        store.configureStore(reducer, initialState, [
            createStoreDiagnostics({ checkActions: false, checkState: false, warnOnDuplicateActions: true, onDuplicateAction: duplicate }),
        ]);
        const action = { type: 'REUSED' };

        store.dispatch(action);
        store.dispatch(action);

        expect(duplicate).toHaveBeenCalledTimes(1);
        expect(duplicate).toHaveBeenCalledWith(action);
    });

    test('requires and applies an explicit handled-action predicate', () => {
        expect(() => createStoreDiagnostics({ warnOnUnhandledActions: true }))
            .toThrow('isActionHandled must be provided');

        const unhandled = jest.fn();
        const initialState = { value: 0 };
        const reducer: Reducer<typeof initialState, AnyAction> = (state = initialState) => state;
        const store = new NgRedux<typeof initialState>();
        store.configureStore(reducer, initialState, [
            createStoreDiagnostics({
                checkActions: false,
                checkState: false,
                warnOnUnhandledActions: true,
                isActionHandled: action => action.type === 'KNOWN',
                onUnhandledAction: unhandled,
            }),
        ]);

        store.dispatch({ type: 'UNKNOWN' });

        expect(unhandled).toHaveBeenCalledWith({ type: 'UNKNOWN' });
    });
});
