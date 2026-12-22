import { inject, provideAppInitializer } from '@angular/core';
import { provideRouter } from '@angular/router';

import { createStoreDiagnostics, NgRedux, provideNgRedux, ReducerRegistry } from '@angular-redux3/store';
import { provideReduxRouter } from '@angular-redux3/store/router';

import { initialState, rootReducer } from './demo-state';
import { DemoRouteComponent } from './app.component';

/** Basic standalone provider configuration without SSR hydration or persistence. */
export const simpleAppConfig = {
    providers: [
        provideRouter([{ path: 'demo', component: DemoRouteComponent }]),
        provideNgRedux({
            reducer: rootReducer,
            initialState,
            middleware: [createStoreDiagnostics()],
        }),
        provideReduxRouter(),
        provideAppInitializer(() => {
            ReducerRegistry.getInstance(inject(NgRedux)).setBaseReducer(rootReducer);
        }),
    ],
};
