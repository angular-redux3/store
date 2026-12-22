import {
    DestroyRef,
    EnvironmentProviders,
    inject,
    makeEnvironmentProviders,
    provideAppInitializer,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { AnyAction } from 'redux';
import { filter } from 'rxjs';

import { NgRedux } from '@angular-redux3/store';

export interface ReduxRouterNavigation {
    url: string;
}

export interface ReduxRouterConfig {
    /** Create the Redux action dispatched after a successful navigation. */
    action?: (navigation: ReduxRouterNavigation) => AnyAction;
}

/**
 * Synchronizes successful Angular Router navigations to Redux.
 * Import from `@angular-redux3/store/router`; applications provide their own
 * reducer for the dispatched navigation action.
 */
export function provideReduxRouter(config: ReduxRouterConfig = {}): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideAppInitializer(() => {
            const router = inject(Router);
            const store = inject(NgRedux);
            const destroyRef = inject(DestroyRef);
            const createAction = config.action
                ?? ((navigation: ReduxRouterNavigation): AnyAction => ({
                    type: 'ROUTER/NAVIGATION_END',
                    payload: navigation,
                }));

            const subscription = router.events.pipe(
                filter((event): event is NavigationEnd => event instanceof NavigationEnd),
            ).subscribe(event => {
                store.dispatch(createAction({ url: event.urlAfterRedirects }));
            });

            destroyRef.onDestroy(() => subscription.unsubscribe());
        }),
    ]);
}
