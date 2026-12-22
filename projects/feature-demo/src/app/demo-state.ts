import { AnyAction, combineReducers, Reducer } from 'redux';

import {
    AbstractReducer,
    Action,
    createActionGroup,
    createAsyncAction,
    createEntityAdapter,
    createFeaturePropertySelector,
    createFeatureSelector,
    createSelector,
    createTypedAction,
    EntityState,
} from '@angular-redux3/store';

export interface Todo {
    id: number;
    title: string;
}

export interface DemoFeatureState {
    count: number;
    todos: EntityState<Todo>;
    preferences: {
        theme: string;
    };
    search: {
        loading: boolean;
        requestId?: string;
        result?: string;
        error?: string;
    };
    refreshToken: number;
    refreshMessage: string;
    routeUrl: string;
    componentNote?: {
        note: string;
    };
}

export interface AppState {
    demo: DemoFeatureState;
    legacyDemo: {
        message: string;
    };
    componentDemo?: {
        note: string;
    };
    lazyDemo?: {
        loaded: boolean;
    };
}

export const todoAdapter = createEntityAdapter<Todo>({
    selectId: todo => todo.id,
    sortComparer: (left, right) => left.title.localeCompare(right.title),
});

export const initialDemoState: DemoFeatureState = {
    count: 0,
    todos: todoAdapter.getInitialState(),
    preferences: { theme: 'light' },
    search: { loading: false },
    refreshToken: 0,
    refreshMessage: 'No refresh requested yet.',
    routeUrl: '/',
};

export const DemoActions = createActionGroup({
    source: 'Demo',
    events: {
        'Increment': void 0 as void,
        'Add Todo': '' as string,
        'Remove Todo': 0 as number,
        'Refresh': void 0 as void,
        'Refresh Complete': '' as string,
        'Set Theme': '' as string,
        'Component Message': '' as string,
    },
});

export const setCount = createTypedAction<number>('demo/set-count');

export class CounterReducer extends AbstractReducer {
    @Action
    increment(state: DemoFeatureState): DemoFeatureState {
        return { ...state, count: state.count + 1 };
    }
}

const decoratedCounterReducer = CounterReducer.createReducer<DemoFeatureState>(initialDemoState);

export const searchUser = createAsyncAction<string, string>(
    'demo/search',
    (query, { signal }) => new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
            signal.removeEventListener('abort', abort);
            resolve(`Example result for “${query}”`);
        }, 500);
        const abort = () => {
            clearTimeout(timer);
            reject(Object.assign(new Error('Search cancelled.'), { name: 'AbortError' }));
        };
        signal.addEventListener('abort', abort, { once: true });
    }),
    { latestOnly: true },
);

function demoReducer(state = initialDemoState, action: AnyAction): DemoFeatureState {
    const counterState = decoratedCounterReducer(state, action);
    if (counterState !== state) {
        return counterState;
    }

    switch (action.type) {
        case DemoActions.Increment.type:
            return { ...state, count: state.count + 1 };
        case DemoActions['Add Todo'].type:
            return { ...state, todos: todoAdapter.addOne(state.todos, {
                id: state.todos.ids.reduce<number>((maximum, id) => Math.max(maximum, Number(id)), 0) + 1,
                title: action['payload'],
            }) };
        case DemoActions['Remove Todo'].type:
            return { ...state, todos: todoAdapter.removeOne(state.todos, action['payload']) };
        case DemoActions.Refresh.type:
            return { ...state, refreshToken: state.refreshToken + 1 };
        case DemoActions['Refresh Complete'].type:
            return { ...state, refreshMessage: action['payload'] };
        case DemoActions['Set Theme'].type:
            return {
                ...state,
                preferences: { ...state.preferences, theme: action['payload'] },
            };
        case setCount.type:
            return { ...state, count: action['payload'] };
        case searchUser.pending.type:
            return { ...state, search: { loading: true, requestId: action['payload'].requestId } };
        case searchUser.fulfilled.type:
            if (state.search.requestId !== action['payload'].requestId) {
                return state;
            }
            return {
                ...state,
                search: {
                    loading: false,
                    requestId: action['payload'].requestId,
                    result: action['payload'].result,
                },
            };
        case searchUser.rejected.type:
            if (state.search.requestId !== action['payload'].requestId) {
                return state;
            }
            return {
                ...state,
                search: {
                    loading: false,
                    requestId: action['payload'].requestId,
                    error: String(action['payload'].error),
                },
            };
        case 'ROUTER/NAVIGATION_END':
            return { ...state, routeUrl: action['payload'].url };
        default:
            return state;
    }
}

const combinedReducer: Reducer<AppState, AnyAction> = combineReducers({
    demo: demoReducer,
    legacyDemo: (state: { message: string } = { message: 'Legacy substore is ready.' }, action: AnyAction) =>
        action.type === 'LEGACY/SET_MESSAGE' ? { message: action['payload'] } : state,
});

export const rootReducer: Reducer<AppState, AnyAction> = (state, action) => {
    if (!state) {
        return combinedReducer(state, action);
    }

    const { lazyDemo, ...knownState } = state;
    const nextState = combinedReducer(knownState, action);
    return lazyDemo === undefined ? nextState : { ...nextState, lazyDemo };
};

export const initialState: AppState = {
    demo: initialDemoState,
    legacyDemo: { message: 'Legacy substore is ready.' },
};

export const selectDemo = createFeatureSelector<AppState, 'demo'>('demo');
export const selectCount = createFeaturePropertySelector(selectDemo, 'count');
export const selectDoubleCount = createSelector(selectCount, count => count * 2);
export const todoSelectors = todoAdapter.getSelectors<AppState>(state => state.demo.todos);

export const componentNoteReducer: Reducer<{ note: string }, AnyAction> = (
    state = { note: 'Edit me from the component-scoped store.' },
    action,
) => action.type === 'COMPONENT/SET_NOTE'
    ? { note: action['payload'] }
    : state;

export const legacySubstoreReducer: Reducer<{ message: string }, AnyAction> = (
    state = { message: 'Legacy substore is ready.' },
    action,
) => action.type === 'LEGACY/SET_MESSAGE'
    ? { message: action['payload'] }
    : state;

export const lazyDemoReducer: Reducer<{ loaded: boolean }, AnyAction> = (
    state = { loaded: true },
) => state;
