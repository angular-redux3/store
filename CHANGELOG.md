# Changelog

## 22.0.0 - 2026-12-22

- Added typed async request lifecycle actions with cancellation, request IDs, and optional latest-request-wins dispatch behavior.
- Added opt-in versioned state persistence with slice selection, migration hooks, custom storage/serialization, and SSR-safe operation when storage is omitted.
- Added the optional `@angular-redux3/store/router` secondary entrypoint to dispatch successful Angular Router navigations to Redux.
- Added opt-in reducer diagnostics for action/state serializability, reducer timing, duplicate action instances, and unhandled actions.
- Corrected signal documentation to describe injector-scoped `storeSignal()` and documented the limitations of legacy static store access.
- Added a responsive standalone feature demo with a live action tracker, examples of the store APIs, and coverage of the optional Router entrypoint and test utilities.
- Fixed reducer state freezing to run after draft finalization so draft updates don't crash when freezing is enabled.
- Upgraded to Angular 22 and TypeScript 6. Use the 21.x library line for Angular 21.
- Declared support for Redux 4.2.1 and Redux 5.x. Fixed store enhancer types so native Redux middleware can be passed to the Angular provider without treating the enhancer's store extension as the root state.
- Added browser coverage for native Redux middleware and CI checks with both Redux majors. The npm staging workflow now runs Karma against the production package before submission.
- Isolated reducers and lazy-reducer registries per store. Prefer injecting `NgRedux` over the deprecated static `NgRedux.store` accessor in multi-app and SSR setups.
- Fixed component-slice initialization and teardown, including substores that use the same reducer.
- Preserved additional entity state during CRUD operations, falsy action payloads, and empty-string and zero selector keys. Isolated decorated action creators by reducer class.
- Fixed manual effect triggers and action-effect cleanup, and made Redux DevTools subscriptions safe across repeated start and stop events.
- Enabled CI on pull request updates as well as new pull requests.

## 21.2.2 - 2026-12-22

- Fixed the reducer draft regression introduced in 21.1.0: top-level and nested writes now update the returned state without mutating the previous state.
- Fixed draft behavior for frozen state, array truncation, property deletion and definition, cycles, supported built-ins, and explicit falsy reducer returns. Middleware can call `next` more than once without skipping the remaining chain.
- Added reducer regression tests and Karma coverage for dispatch, selectors, and rendering in Zone.js and zoneless Angular apps.
- Added GitHub Actions Trusted Publishing with npm staged releases and maintainer approval.

## 21.2.1 (Git tag only; not published to npm)

- The tag still declared package version `21.2.0`. Its reducer fixes and tests shipped in `21.2.2`.

## 21.2.0 - 2026-02-26

- Replaced deprecated `APP_INITIALIZER` usage in standalone, zoneless, and hydration providers.
- Coalesced zoneless change detection ticks and made zone detection work after production minification.
- Fixed `createSelector` overloads so `release()` and `recomputations()` are visible to TypeScript callers.
- The reducer draft write regression from 21.1.0 was still present; upgrade to 21.2.2 for that fix.

## 21.1.1 - 2026-02-26

- Patch release of the 21.1.0 source. There were no additional source changes between the two npm release commits.

## 21.1.0 - 2026-02-26

- Fixed selector recomputation tracking, entity sorting on `setOne`, and sub-store subscriptions and teardown.
- Fixed dispatch wrapper cleanup when effects and DevTools trackers coexist.
- Fixed partial compilation errors related to Zone.js and HMR globals and the Redux store factory overload in test utilities.
- Added signal selectors, standalone providers, dual Zone.js/zoneless support, component stores, effects, entity helpers, lazy reducers, SSR hydration, HMR, and typed helpers.
- Known regression: the changed reducer Proxy set trap could lose draft updates or mutate previous state. Fixed in 21.2.2.

## 21.0.0 - 2026-02-20

- Updated the Angular peer requirements and build/test tooling to Angular 21.
- Aligned RxJS peer ranges with Angular and switched TypeScript module resolution to `bundler`.
