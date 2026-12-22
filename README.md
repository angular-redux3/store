# angular-redux3/store

Angular-redux3/store is a powerful library for building Angular applications with Redux.
Redux is a state management pattern that has become very popular in the JavaScript community for its simplicity and predictability.
It provides a single source of truth for your application's state and uses a unidirectional data flow to manage data changes.

Angular-redux3/store builds upon Redux to provide seamless integration with Angular.
It provides a set of services and decorators that make it easy to manage your application's state and bind it to your Angular components.

[![npm version](https://img.shields.io/npm/v/@angular-redux3/store.svg)](https://www.npmjs.com/package/@angular-redux3/store)
[![downloads per month](https://img.shields.io/npm/dm/@angular-redux3/store.svg)](https://www.npmjs.com/package/@angular-redux3/store)

## Support

| Angular | `@angular-redux3/store` | Redux | TypeScript | Node.js |
| --- | --- | --- | --- | --- |
| 22.x | 22.x | `^4.2.1` or `^5.0.0` | `>=6.0.0 <6.1.0` | `^22.22.3`, `^24.15.0`, or `^26.0.0` |
| 21.x | 21.x | `^4.2.1` (recommended) | `>=5.9.0 <6.0.0` | `^20.19.0`, `^22.12.0`, or `^24.0.0` |

Both library lines allow RxJS `^6.5.3` or `^7.4.0`. On 22.x, you can keep Redux 4 when upgrading Angular or use Redux 5 without a separate adapter. Use string action types with both Redux majors. See the [quickstart](markdown/quickstart.md) for install commands and the [middleware guide](markdown/middleware.md) for Redux 5 typing differences.

Angular Router support is optional and available from `@angular-redux3/store/router`; applications that do not use that entrypoint do not need `@angular/router` as a dependency.

## Changes from @angular-redux/store

Please note that function names have been changed in this version of the library (as it is a new codebase).
You'll need to adjust accordingly when using it, e.g. select => Select,
with substore => Substore, dispatch => Dispatch etc.

## Getting Started

- I already know what Redux and RxJS are. [Give me the TL;DR](markdown/quickstart.md).
- Take me to the [API docs](https://angular-redux3.github.io/store).
- [Select](markdown/select.md).
- [Dispatch](markdown/dispatch.md).
- [Reducer](markdown/reducer.md).
- [Sub store](markdown/sub-store.md).
- [Middleware](markdown/middleware.md).
- [Mocks](markdown/mock.md).
- [Changelog](CHANGELOG.md).
- [Angular integration features](markdown/angular21-features.md) (signals, async actions, persistence, diagnostics, and optional Router integration).
- [Runnable feature demo](projects/feature-demo/README.md).

## Plugins

- [Undo](https://github.com/angular-redux3/undo).
- [Sync](https://github.com/angular-redux3/sync).

## Resources

- [Getting started with Redux](https://egghead.io/courses/getting-started-with-redux)
- [Awesome Redux: Community Resources](https://github.com/xgrommx/awesome-redux)

## Hacking on angular-redux/store

The workspace builds with Angular 22.0.x so the published library works with applications on the first Angular 22 minor as well as later 22.x releases.

Want to hack on angular-redux3/store or any of the related packages? Feel free to do so, but please test your changes before making any PRs.
Here's how to do that:
1.  Write unit tests. You can check that they work by running `ng test`.
2.  Run the linter. If your editor doesn't do it automatically, do it manually with `ng lint`.

Run `npm run test:browser` to build the production library and test its public API in ChromeHeadless with Karma. Install Chrome first; if Karma cannot find it, set `CHROME_BIN` to the Chrome or Chromium executable. The suite bootstraps a real Angular app in both Zone.js and zoneless modes and checks that lifecycle, click, and external dispatches reach the reducer and update the rendered selectors. CI runs the suite with both Redux 4 and Redux 5.

## Publishing to npm

In the npm settings for [`@angular-redux3/store`](https://www.npmjs.com/package/@angular-redux3/store), add a GitHub Actions [trusted publisher](https://docs.npmjs.com/trusted-publishers/) with owner `angular-redux3`, repository `store`, and workflow filename `publish.yml`. Allow `npm stage publish` (stage-only is recommended) and leave the environment name empty. No npm token secret is needed.

For a release, update the version in [the library package manifest](projects/angular-redux3/store/package.json) and record the changes in the [changelog](CHANGELOG.md). Push a new, matching version tag (`X.Y.Z` or `vX.Y.Z`) from a commit that contains the workflow. The workflow runs unit tests, builds the Angular package, runs Karma against the built package, and stages it from `dist/angular-redux3/store`. A maintainer must review and approve the staged version on npm with 2FA before it becomes publicly available. Add the publication date to the changelog after approval.
