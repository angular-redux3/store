/**
 * angular-redux3
 */

import { Action } from './action.decorator';
import { AbstractReducer } from '../abstract/reducer.abstract';

describe('Action', () => {
    class ExampleReducer {
        static actions: any;

        @Action
        exampleFunction(payload: any) {
            return payload;
        }
    }

    test('should create an action creator for a specific function', () => {
        expect(ExampleReducer.actions.exampleFunction('test payload')).toEqual({
            type: 'ExampleReducer/exampleFunction',
            payload: 'test payload',
        });
    });

    test('TestReducer.addBug() should return an action object with the correct type and payload', () => {
        // Instantiate the test subject
        new ExampleReducer();

        // Call the action creator without a payload
        const result = (ExampleReducer as any).actions['exampleFunction']();

        // Call the action creator with a payload
        const resultPayload = (ExampleReducer as any).actions['exampleFunction']({ test: 'test' });

        // Assert that the action creator without a payload returns an action object with the correct type and no payload
        expect(result).toEqual({
            type: 'ExampleReducer/exampleFunction'
        });

        // Assert that the action creator with a payload returns an action object with the correct type and payload
        expect(resultPayload).toEqual({
            type: 'ExampleReducer/exampleFunction',
            payload: { test: 'test' }
        });
    });

    test.each([0, false, '', null])('should preserve a falsy payload: %p', payload => {
        expect(ExampleReducer.actions.exampleFunction(payload)).toEqual({
            type: 'ExampleReducer/exampleFunction',
            payload,
        });
    });

    test('should keep action creators isolated between reducer subclasses', () => {
        class FirstReducer extends AbstractReducer {
            @Action
            update(payload: unknown) {
                return payload;
            }
        }

        class SecondReducer extends AbstractReducer {
            @Action
            update(payload: unknown) {
                return payload;
            }
        }

        expect(FirstReducer.actions['update']()).toEqual({ type: 'FirstReducer/update' });
        expect(SecondReducer.actions['update']()).toEqual({ type: 'SecondReducer/update' });
    });
});
