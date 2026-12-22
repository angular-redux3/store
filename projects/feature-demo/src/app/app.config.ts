import { DestroyRef, inject, provideAppInitializer } from '@angular/core';
import { provideRouter } from '@angular/router';

import {
    createStoreDiagnostics,
    enableHmr,
    NgRedux,
    persistStore,
    PersistStateOptions,
    provideNgReduxHydration,
    ReducerRegistry,
    restorePersistedState,
    StateStorage,
} from '@angular-redux3/store';
import { provideReduxRouter } from '@angular-redux3/store/router';

import { AppState, initialState, rootReducer } from './demo-state';
import { DemoRouteComponent } from './app.component';

interface PersistedPreferences {
    theme: string;
}

const storage: StateStorage | undefined = typeof window === 'undefined'
    ? undefined
    : window.localStorage;

const persistenceOptions: PersistStateOptions<AppState, PersistedPreferences> = {
    key: 'angular-redux-store-demo',
    version: 1,
    storage,
    select: state => ({ theme: state.demo.preferences.theme }),
    merge: (current, persisted) => ({
        ...current,
        demo: {
            ...current.demo,
            preferences: { ...current.demo.preferences, ...persisted },
        },
    }),
};

const restoredState = restorePersistedState(initialState, persistenceOptions);

export const appConfig = {
    providers: [
        provideRouter([{ path: 'demo', component: DemoRouteComponent }]),
        provideNgReduxHydration({
            reducer: rootReducer,
            initialState: restoredState,
            middleware: [
                createStoreDiagnostics({
                    warnAfterMs: 16,
                    onNonSerializable: (kind, path) => {
                        console.warn(`Non-serializable ${kind} at ${path}`);
                    },
                }),
            ],
        }),
        provideReduxRouter(),
        provideAppInitializer(() => {
            const store = inject(NgRedux<AppState>);
            ReducerRegistry.getInstance(store).setBaseReducer(rootReducer);
            enableHmr(store);
        }),
        provideAppInitializer(() => {
            const store = inject(NgRedux<AppState>);
            const destroyRef = inject(DestroyRef);
            const stopPersistence = persistStore(store, persistenceOptions);
            destroyRef.onDestroy(stopPersistence);
        }),
    ],
};
