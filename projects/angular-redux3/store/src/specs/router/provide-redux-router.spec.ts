import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { AnyAction, Reducer } from 'redux';

import { NgRedux } from '../../services/ng-redux.service';
import { provideReduxRouter } from '@angular-redux3/store/router';

interface RouterState {
    url: string;
}

describe('provideReduxRouter', () => {
    afterEach(() => TestBed.resetTestingModule());

    test('dispatches successful navigation actions and stops with the injector', async () => {
        const events = new Subject<unknown>();
        const initialState = { url: '/' };
        const reducer: Reducer<RouterState, AnyAction> = (state = initialState, action) =>
            action.type === 'ROUTER/NAVIGATION_END' ? { url: action.payload.url } : state;
        const store = new NgRedux<RouterState>();
        store.configureStore(reducer, initialState);

        TestBed.configureTestingModule({
            providers: [
                { provide: Router, useValue: { events } },
                { provide: NgRedux, useValue: store },
                provideReduxRouter(),
            ],
        });

        const initialization = TestBed.inject(ApplicationInitStatus);
        initialization.runInitializers();
        await initialization.donePromise;

        events.next(new NavigationEnd(1, '/before', '/after'));
        expect(store.getState().url).toBe('/after');

        TestBed.resetTestingModule();
        events.next(new NavigationEnd(2, '/after', '/ignored'));
        expect(store.getState().url).toBe('/after');
    });

    test('allows applications to customize the dispatched navigation action', async () => {
        const events = new Subject<unknown>();
        const initialState = { url: '/' };
        const reducer: Reducer<RouterState, AnyAction> = (state = initialState, action) =>
            action.type === 'CUSTOM/ROUTE' ? { url: action.payload.current } : state;
        const store = new NgRedux<RouterState>();
        store.configureStore(reducer, initialState);

        TestBed.configureTestingModule({
            providers: [
                { provide: Router, useValue: { events } },
                { provide: NgRedux, useValue: store },
                provideReduxRouter({
                    action: ({ url }) => ({ type: 'CUSTOM/ROUTE', payload: { current: url } }),
                }),
            ],
        });

        const initialization = TestBed.inject(ApplicationInitStatus);
        initialization.runInitializers();
        await initialization.donePromise;
        events.next(new NavigationEnd(1, '/old', '/custom'));

        expect(store.getState().url).toBe('/custom');
    });
});
