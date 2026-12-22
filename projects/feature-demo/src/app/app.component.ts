import { AsyncPipe } from '@angular/common';
import { Component, inject, OnDestroy, Signal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterOutlet } from '@angular/router';
import { EMPTY, Observable, timer } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AnyAction } from 'redux';

import {
    AsyncRequestHandle,
    createComponentSlice,
    Dispatch,
    loadReducer,
    linkedStoreSignal,
    NgRedux,
    rxEffect,
    RxEffectRef,
    Select,
    SelectSignal,
    selectSignal,
    storeSignal,
    StoreActionTracker,
    Substore,
} from '@angular-redux3/store';

import {
    AppState,
    componentNoteReducer,
    CounterReducer,
    DemoActions,
    lazyDemoReducer,
    legacySubstoreReducer,
    selectDoubleCount,
    searchUser,
    todoSelectors,
} from './demo-state';

@Substore(legacySubstoreReducer)
@Component({
    selector: 'demo-legacy-store',
    standalone: true,
    imports: [AsyncPipe, FormsModule],
    template: `
      <p class="status">Scoped message: {{ message$ | async }}</p>
      <div class="controls">
        <input [(ngModel)]="messageDraft" aria-label="Legacy substore message">
        <button (click)="saveMessage()">Dispatch via @Dispatch</button>
      </div>
    `,
})
export class LegacySubstoreComponent {
    readonly ngRedux = inject(NgRedux<AppState>);
    messageDraft = 'Updated by a legacy decorator.';

    @Select('message')
    readonly message$!: Observable<string>;

    basePath(): string[] {
        return ['legacyDemo'];
    }

    @Dispatch
    saveMessage(): AnyAction {
        return { type: 'LEGACY/SET_MESSAGE', payload: this.messageDraft };
    }
}

@Component({
    selector: 'demo-root',
    standalone: true,
    imports: [AsyncPipe, FormsModule, RouterOutlet, LegacySubstoreComponent],
    templateUrl: './app.component.html',
    styleUrl: './app.component.css',
})
export class AppComponent implements OnDestroy {
    readonly store = inject(NgRedux<AppState>);
    private readonly router = inject(Router);

    readonly count = storeSignal<number>(state => state.demo.count);
    readonly doubleCount = selectSignal(this.store, selectDoubleCount);
    readonly optimisticTheme = linkedStoreSignal(this.store, state => state.demo.preferences.theme);
    readonly todos$ = this.store.select(todoSelectors.selectAll);
    readonly search$ = this.store.select(state => state.demo.search);
    readonly routeUrl$ = this.store.select(state => state.demo.routeUrl);
    readonly refreshMessage$ = this.store.select(state => state.demo.refreshMessage);

    readonly componentSlice = createComponentSlice({
        key: 'componentNote',
        basePath: ['demo'],
        reducer: componentNoteReducer,
        initialState: { note: 'Edit me from the component-scoped store.' },
    });
    readonly componentNote = this.componentSlice.selectSignal<string>('note');
    readonly tracker = new StoreActionTracker(this.store);
    readonly trackerInfo = this.tracker.getInfoSignal();
    readonly lazyLoaded = signal(false);

    @Select(state => state.demo.count)
    readonly count$!: Observable<number>;

    @SelectSignal(state => state.demo.count)
    readonly countFromDecorator!: Signal<number>;

    todoTitle = '';
    searchQuery = '';
    componentNoteDraft = '';

    private readonly refreshEffect: RxEffectRef;
    private unloadLazyReducer?: () => void;
    private activeSearch?: AsyncRequestHandle<string>;

    constructor() {
        void this.countFromDecorator;
        this.tracker.enable();
        this.refreshEffect = rxEffect(
            this.store,
            state => state.demo.refreshToken,
            token => token === 0
                ? EMPTY
                : timer(400).pipe(
                    tap(() => this.store.dispatch(
                        DemoActions['Refresh Complete'](`Refresh ${token} completed through rxEffect.`),
                    )),
                ),
            { concurrency: 'switch' },
        );
    }

    @Dispatch
    incrementWithLegacyDecorator(): AnyAction {
        return CounterReducer.actions['increment']();
    }

    incrementWithActionGroup(): void {
        this.store.dispatch(DemoActions.Increment());
    }

    addTodo(): void {
        const title = this.todoTitle.trim();
        if (!title) {
            return;
        }
        this.store.dispatch(DemoActions['Add Todo'](title));
        this.todoTitle = '';
    }

    removeTodo(id: number): void {
        this.store.dispatch(DemoActions['Remove Todo'](id));
    }

    search(): void {
        const request = searchUser.run(this.store, this.searchQuery.trim());
        this.activeSearch = request;
        request.promise.catch(error => {
            if (error?.name !== 'AbortError') {
                console.error('Demo search failed.', error);
            }
        });
    }

    cancelSearch(): void {
        this.activeSearch?.cancel();
    }

    requestRefresh(): void {
        this.store.dispatch(DemoActions.Refresh());
    }

    saveTheme(): void {
        this.store.dispatch(DemoActions['Set Theme'](this.optimisticTheme()));
    }

    updateComponentNote(): void {
        this.componentSlice.dispatch({
            type: 'COMPONENT/SET_NOTE',
            payload: this.componentNoteDraft,
        });
        this.componentNoteDraft = '';
    }

    loadLazyFeature(): void {
        if (!this.unloadLazyReducer) {
            this.unloadLazyReducer = loadReducer('lazyDemo', lazyDemoReducer, this.store);
            this.lazyLoaded.set(true);
        }
    }

    openRouterDemo(): void {
        void this.router.navigateByUrl('/demo');
    }

    ngOnDestroy(): void {
        this.activeSearch?.cancel();
        this.refreshEffect.destroy();
        this.tracker.disable();
        this.unloadLazyReducer?.();
    }
}

@Component({
    selector: 'demo-route',
    standalone: true,
    template: `<p class="status">Router integration active. Current Redux URL: {{ routeUrl() }}</p>`,
})
export class DemoRouteComponent {
    readonly routeUrl = storeSignal<string>(state => state.demo.routeUrl);
}
