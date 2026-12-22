# Redux middleware

Native Redux middleware wraps dispatch. With either Redux 4.2.1 or Redux 5, pass the store enhancer returned by Redux's `applyMiddleware` in `enhancers`. This is separate from the library's `middleware` option, which runs inside the reducer.

```typescript
import { provideNgRedux } from '@angular-redux3/store';
import { applyMiddleware } from 'redux';
import type { Middleware as ReduxMiddleware } from 'redux';
import { INITIAL_STATE, rootReducer } from './state';

const logger: ReduxMiddleware = store => next => action => {
    console.log('Dispatching:', action);
    const result = next(action);
    console.log('New state:', store.getState());
    return result;
};

export const appConfig = {
    providers: [
        provideNgRedux({
            reducer: rootReducer,
            initialState: INITIAL_STATE,
            enhancers: [applyMiddleware(logger)],
        }),
    ],
};
```

For an NgModule-based app, pass `[applyMiddleware(logger)]` as the fourth argument to `ngRedux.configureStore()`. Redux 5 types the incoming `action` and the return value from `next(action)` as `unknown`. Narrow the value before reading properties such as `action.type`; forwarding it unchanged works with both majors. See the [Redux migration guide](https://redux.js.org/usage/migrations/migrating-rtk-2#middleware-type-changed---middleware-action-and-next-are-typed-as-unknown) for details.

# Reducer middleware
angular-redux3 Middleware is a function that sits between reducers in the `angular-redux3/store` data flow process.
Its purpose is to intercept and process actions reducers.
To use middleware, you must first define a middleware function that conforms to the `angular-redux3/store` middleware API.
Here is an example of how to define and use middleware in an application:

```typescript
@NgModule({
    declarations: [],
    imports: [
        CommonModule,
        NgReduxModule
    ]
})
export class StoreModule {
    constructor(ngRedux: NgRedux<IAppState>, devTools: DevToolsExtension) {
        const middleware1 = (state: any, action: any, next: any) => {
            console.log('old state: ', state);
            new_state = next(state, action);
            console.log('new state: ', new_state);

            return new_state;
        };

        const middleware2 = (state: any, action: any, next: any) => {
            // `state` is a state from middleware1
            console.log('Middleware 2');
            // change the state fron next reducer
            state = { ...state, name: 'xxx' };
            
            return next(state, action);
        };

        let enhancer: Array<any> = [];
        let middleware: Array<Middleware> = [
            middleware1,
            middleware2
        ];

        if (devTools.enhancer() && isDevMode())
            enhancer = [
                devTools.enhancer(),
            ];

        ngRedux.configureStore(rootReducer, INITIAL_STATE, middleware, enhancer);
    }
}
```
In this example, the `Middleware` function is defined with three parameters: `store`, `next`, and `action`.
- `store` store object from preview reducer.
- `next` is a function that calls the next reducer in the chain.
- `action` is the current action from preview reducer.

> Note that middleware can also modify the `action` or `state` before it is sent to the next reducer.
> To modify the `action` or `state`, simply modify the `action` parameter before calling `next(state, action)`.
> The root reducer is the last member of the middleware chain.
