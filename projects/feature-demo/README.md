# Angular Redux Store Feature Demo

This runnable standalone app collects examples of the library's application
features in one place. It uses the workspace source through the
`@angular-redux3/store` path mapping.

From the repository root:

```sh
npm run start:demo
```

The showcase includes:

- Standalone store setup with SSR `TransferState` hydration, optional
  `@angular-redux3/store/router` navigation actions, a basic standalone
  configuration in `src/app/app.config.simple.ts`, and an explicit zoneless
  alternative in `src/app/app.config.zoneless.ts`.
- Injector-scoped `storeSignal()`, `selectSignal()`, `linkedStoreSignal()`,
  selectors, typed action creators/action groups, entity adapters, and the
  legacy `@Action`, `@Select`, `@SelectSignal`, `@Dispatch`, and `@Substore`
  APIs.
- Async lifecycle actions with request IDs, latest-request cancellation, and
  stale-result protection; state-based `rxEffect`; component and lazy reducer
  slices.
- Opt-in reducer diagnostics, explicit versioned persistence, deep-freezing,
  DevTools metadata, and HMR helper wiring.
- Test utility examples in `src/app/feature-demo.spec.ts`.

The HMR helper is active only in development bundlers that expose
`module.hot`. For SSR, use an Angular server bootstrap with the same hydration
provider; persistence omits browser storage on the server.
