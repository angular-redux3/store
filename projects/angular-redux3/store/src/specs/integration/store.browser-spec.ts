import { AsyncPipe } from '@angular/common';
import {
    ApplicationRef, ChangeDetectionStrategy, Component, ErrorHandler, inject, NgZone, OnInit,
    provideZoneChangeDetection, provideZonelessChangeDetection,
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { AbstractReducer, Action, Dispatch, NgRedux, provideNgRedux, Select } from '@angular-redux3/store';
import type { NgReduxConfig } from '@angular-redux3/store';
import { applyMiddleware } from 'redux';
import type { Middleware as ReduxMiddleware } from 'redux';
import type { Observable } from 'rxjs';

interface State {
    counter: { value: number };
    label: string;
    items: string[];
    count: number;
    nested: { count: number; note?: string };
    metrics?: {
        counts: Map<string, number>;
        tags: Set<string>;
        date: Date;
        samples: Uint8Array;
    };
}

const initialState: State = { counter: { value: 0 }, label: 'initial', items: [], count: 0, nested: { count: 0 } };

class CounterReducer extends AbstractReducer {
    @Action
    increment(state: State): State {
        return { ...state, counter: { value: state.counter.value + 1 } };
    }

    @Action
    rename(state: State, label: string): State {
        return { ...state, label };
    }

    // Mutating actions exercise the reducer's draft proxy rather than returning new objects.
    @Action
    add(state: State, amount: number): void {
        state.counter.value += amount;
    }

    @Action
    setLabel(state: State, label: string): void {
        state.label = label;
    }

    @Action
    addItem(state: State, item: string): void {
        state.items.push(item);
    }

    @Action
    incrementDraft(state: State): void {
        state.count++;
    }

    @Action
    incrementNestedDraft(state: State): void {
        state.nested.count++;
    }

    @Action
    truncateItems(state: State): void {
        state.items.length = 1;
    }

    @Action
    editNestedDraft(state: State): void {
        delete state.nested.note;
        Object.defineProperty(state.nested, 'count', {
            value: 2,
            writable: true,
            enumerable: true,
            configurable: true,
        });
    }

    @Action
    updateMetrics(state: State): void {
        const metrics = state.metrics;
        if (!metrics) throw new Error('Metrics must be initialized before updating them');

        metrics.counts.set('visits', 1);
        metrics.tags.add('active');
        metrics.date.setTime(1000);
        metrics.samples[0] = 9;
    }
}

const createInitialState = (): State => structuredClone(initialState);
const summarizeMetrics = (metrics: State['metrics']): string => metrics
    ? `${metrics.counts.get('visits')}/${metrics.tags.has('active')}/${metrics.date.getTime()}/${metrics.samples[0]}`
    : '';

@Component({
    selector: 'browser-counter',
    imports: [AsyncPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <button (click)="increment()">Increment</button>
        <output id="count">{{ count$ | async }}</output>
        <output id="doubled">{{ doubled$ | async }}</output>
        <output id="label">{{ label$ | async }}</output>
        <button id="draft-increment" (click)="incrementDraft()">Increment draft</button>
        <button id="nested-increment" (click)="incrementNestedDraft()">Increment nested draft</button>
        <output id="draft-count">{{ draftCount$ | async }}</output>
        <output id="nested-count">{{ nestedCount$ | async }}</output>
        <output id="items">{{ (items$ | async)?.join(',') }}</output>
        <output id="nested-note">{{ (nestedNote$ | async) ?? 'missing' }}</output>
        <output id="metrics">{{ metrics$ | async }}</output>
    `,
})
class CounterComponent implements OnInit {
    private readonly store: NgRedux<State> = inject(NgRedux);

    @Select(['counter', 'value']) readonly count$: Observable<number>;
    readonly doubled$ = this.store.select((state: State) => state.counter.value * 2);
    readonly label$ = this.store.select<string>('label');
    @Select('count') readonly draftCount$: Observable<number>;
    @Select(['nested', 'count']) readonly nestedCount$: Observable<number>;
    readonly items$ = this.store.select<string[]>('items');
    readonly nestedNote$ = this.store.select<string | undefined>(['nested', 'note']);
    readonly metrics$ = this.store.select(state => summarizeMetrics(state.metrics));

    ngOnInit(): void {
        this.store.dispatch(CounterReducer.actions['increment']());
    }

    @Dispatch
    increment() {
        return CounterReducer.actions['increment']();
    }

    @Dispatch
    incrementDraft() {
        return CounterReducer.actions['incrementDraft']();
    }

    @Dispatch
    incrementNestedDraft() {
        return CounterReducer.actions['incrementNestedDraft']();
    }
}

for (const [mode, provideChangeDetection] of [
    ['Zone.js', provideZoneChangeDetection],
    ['zoneless', provideZonelessChangeDetection],
] as const) {
    describe(`Browser store integration (${mode})`, () => {
        let host: HTMLElement;
        let app: ApplicationRef | undefined;
        let errorHandler: ErrorHandler;

        beforeEach(() => {
            host = document.createElement('browser-counter');
            document.body.appendChild(host);
            errorHandler = new ErrorHandler();
            spyOn(errorHandler, 'handleError').and.callThrough();
        });

        afterEach(() => {
            app?.destroy();
            app = undefined;
            host.remove();
            expect(errorHandler.handleError).not.toHaveBeenCalled();
        });

        async function start(
            state = createInitialState(),
            enhancers?: NgReduxConfig<State>['enhancers'],
        ): Promise<ApplicationRef> {
            app = await bootstrapApplication(CounterComponent, {
                providers: [
                    provideChangeDetection(),
                    provideNgRedux({
                        reducer: CounterReducer.createReducer<State>(createInitialState()),
                        initialState: state,
                        enhancers,
                    }),
                    { provide: ErrorHandler, useValue: errorHandler },
                ],
            });
            await app.whenStable();
            return app;
        }

        function rendered(): Array<string | null | undefined> {
            return ['count', 'doubled', 'label'].map(id => host.querySelector(`#${id}`)?.textContent);
        }

        function output(id: string): string | null | undefined {
            return host.querySelector(`#${id}`)?.textContent;
        }

        it('bootstraps and renders an action dispatched during initial change detection', async () => {
            const application = await start();

            expect(application.injector.get(NgRedux).getState()).toEqual({
                counter: { value: 1 },
                label: 'initial',
                items: [],
                count: 0,
                nested: { count: 0 },
            });
            expect(rendered()).toEqual(['1', '2', 'initial']);
        });

        it('renders decorated click dispatches and actions dispatched outside Angular', async () => {
            const application = await start();
            const store = application.injector.get(NgRedux);
            const zone = application.injector.get(NgZone);
            const counts: number[] = [];
            const subscription = store.select<number>(['counter', 'value']).subscribe(value => counts.push(value));

            try {
                host.querySelector('button')!.click();
                await application.whenStable();
                expect(rendered()).toEqual(['2', '4', 'initial']);

                const action = CounterReducer.actions['rename']('updated');
                expect(zone.runOutsideAngular(() => store.dispatch(action))).toBe(action);
                await application.whenStable();

                expect(rendered()).toEqual(['2', '4', 'updated']);
                expect(counts).toEqual([1, 2]);
            } finally {
                subscription.unsubscribe();
            }
        });

        it('dispatches through native Redux middleware and renders the resulting state', async () => {
            const seen: unknown[] = [];
            const middleware: ReduxMiddleware = () => next => action => {
                seen.push(action);

                return next(action);
            };
            const application = await start(createInitialState(), [applyMiddleware(middleware)]);
            const store = application.injector.get(NgRedux);
            const action = CounterReducer.actions['add'](3);

            expect(store.dispatch(action)).toBe(action);
            await application.whenStable();

            expect(seen[seen.length - 1]).toBe(action);
            expect(rendered()).toEqual(['4', '8', 'initial']);
        });

        it('applies reducers that mutate the draft state', async () => {
            const application = await start();
            const store = application.injector.get(NgRedux);
            const itemCounts: number[] = [];
            const subscription = store.select((state: State) => state.items.length)
                .subscribe(count => itemCounts.push(count));

            try {
                store.dispatch(CounterReducer.actions['add'](10));
                store.dispatch(CounterReducer.actions['setLabel']('mutated'));
                store.dispatch(CounterReducer.actions['addItem']('a'));
                store.dispatch(CounterReducer.actions['addItem']('b'));
                await application.whenStable();

                expect(store.getState()).toEqual(jasmine.objectContaining({ counter: { value: 11 }, label: 'mutated', items: ['a', 'b'] }));
                expect(itemCounts).toEqual([0, 1, 2]);
                expect(rendered()).toEqual(['11', '22', 'mutated']);
            } finally {
                subscription.unsubscribe();
            }
        });

        it('applies top-level and nested draft increments dispatched from the component', async () => {
            const application = await start();
            const store = application.injector.get(NgRedux);
            const selected = { count: [] as number[], nested: [] as number[] };
            const subscriptions = [
                store.select<number>('count').subscribe(value => selected.count.push(value)),
                store.select<number>(['nested', 'count']).subscribe(value => selected.nested.push(value)),
            ];
            const counts = () => ['draft-count', 'nested-count'].map(id => host.querySelector(`#${id}`)?.textContent);

            try {
                expect(counts()).toEqual(['0', '0']);

                const beforeTopLevel = store.getState();
                host.querySelector<HTMLButtonElement>('#draft-increment')!.click();
                await application.whenStable();
                expect(store.getState().count).toBe(1);
                expect(beforeTopLevel.count).toBe(0);

                const beforeNested = store.getState();
                host.querySelector<HTMLButtonElement>('#nested-increment')!.click();
                await application.whenStable();
                expect(store.getState().nested.count).toBe(1);
                expect(beforeNested.nested.count).toBe(0);

                expect(selected).toEqual({ count: [0, 1], nested: [0, 1] });
                expect(counts()).toEqual(['1', '1']);
            } finally {
                subscriptions.forEach(subscription => subscription.unsubscribe());
            }
        });

        it('emits a new array to a reference selector when a draft truncates it', async () => {
            const application = await start({ ...createInitialState(), items: ['a', 'b', 'c'] });
            const store = application.injector.get(NgRedux);
            const before = store.getState();
            const selected: string[][] = [];
            const subscription = store.select<string[]>('items').subscribe(items => selected.push(items));

            try {
                expect(output('items')).toBe('a,b,c');
                store.dispatch(CounterReducer.actions['truncateItems']());
                await application.whenStable();

                expect(output('items')).toBe('a');
                expect(selected).toEqual([['a', 'b', 'c'], ['a']]);
                expect(store.getState().items).not.toBe(before.items);
                expect(store.getState().nested).toBe(before.nested);
                expect(before.items).toEqual(['a', 'b', 'c']);
            } finally {
                subscription.unsubscribe();
            }
        });

        it('renders property deletion and definition without mutating a frozen branch', async () => {
            const frozen = Object.freeze({ count: 0, note: 'keep in history' });
            const application = await start({ ...createInitialState(), nested: frozen });
            const store = application.injector.get(NgRedux);
            const before = store.getState();

            expect(output('nested-count')).toBe('0');
            expect(output('nested-note')).toBe('keep in history');
            store.dispatch(CounterReducer.actions['editNestedDraft']());
            await application.whenStable();

            expect(output('nested-count')).toBe('2');
            expect(output('nested-note')).toBe('missing');
            expect(store.getState().nested).toEqual({ count: 2 });
            expect(before.nested).toBe(frozen);
            expect(frozen).toEqual({ count: 0, note: 'keep in history' });
        });

        it('renders draft updates to Map, Set, Date and typed-array values', async () => {
            const application = await start({
                ...createInitialState(),
                metrics: {
                    counts: new Map([['visits', 0]]),
                    tags: new Set(),
                    date: new Date(0),
                    samples: new Uint8Array([3]),
                },
            });
            const store = application.injector.get(NgRedux);
            const before = store.getState().metrics;
            const selected: State['metrics'][] = [];
            const subscription = store.select<State['metrics']>('metrics').subscribe(metrics => selected.push(metrics));

            try {
                expect(output('metrics')).toBe('0/false/0/3');
                store.dispatch(CounterReducer.actions['updateMetrics']());
                await application.whenStable();

                expect(output('metrics')).toBe('1/true/1000/9');
                expect(selected.map(summarizeMetrics)).toEqual(['0/false/0/3', '1/true/1000/9']);
                expect(summarizeMetrics(before)).toBe('0/false/0/3');
            } finally {
                subscription.unsubscribe();
            }
        });
    });
}
