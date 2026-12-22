import { provideRouter } from '@angular/router';

import { createStoreDiagnostics, provideNgReduxZoneless } from '@angular-redux3/store';
import { provideReduxRouter } from '@angular-redux3/store/router';

import { initialState, rootReducer } from './demo-state';
import { DemoRouteComponent } from './app.component';

/** Alternative standalone configuration for explicitly zoneless change detection. */
export const zonelessAppConfig = {
    providers: [
        provideRouter([{ path: 'demo', component: DemoRouteComponent }]),
        provideNgReduxZoneless({
            reducer: rootReducer,
            initialState,
            changeDetection: 'tick',
            middleware: [createStoreDiagnostics()],
        }),
        provideReduxRouter(),
    ],
};
