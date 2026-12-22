# angular-redux3/store

angular-redux3/store is a powerful library for building Angular applications with Redux.
Redux is a state management pattern that has become very popular in the JavaScript community for its simplicity and predictability.
It provides a single source of truth for your application's state and uses a unidirectional data flow to manage data changes.

angular-redux3/store builds upon Redux to provide seamless integration with Angular.
It provides a set of services and decorators that make it easy to manage your application's state and bind it to your Angular components.

[![Discord](https://img.shields.io/discord/1050521693795405874?logo=angular-redux3)](https://discord.com/invite/7BnsAqst6W)
[![npm version](https://img.shields.io/npm/v/@angular-redux3/store.svg)](https://www.npmjs.com/package/@angular-redux3/store)
[![downloads per month](https://img.shields.io/npm/dm/@angular-redux3/store.svg)](https://www.npmjs.com/package/@angular-redux3/store)

## Support

Use `@angular-redux3/store@22` with Angular `22.x`, Redux `^4.2.1` or `^5.0.0`, and RxJS `^6.5.3` or `^7.4.0`. No Redux adapter is needed. Use string action types with either Redux major.

Angular 22 requires TypeScript `>=6.0.0 <6.1.0` and Node.js `^22.22.3`, `^24.15.0`, or `^26.0.0`. For Angular `21.x`, stay on `@angular-redux3/store@21` with Redux 4.2.1.

See the [compatibility matrix](https://github.com/angular-redux3/store#support) for both library lines and the [changelog](https://github.com/angular-redux3/store/blob/main/CHANGELOG.md) for release history.

## Changes from @angular-redux/store

Please note that function names have been changed in this version of the library (as it is a new codebase).
You'll need to adjust accordingly when using it, e.g. select => Select,
with substore => Substore, dispatch => Dispatch etc.

## Getting Started

- I already know what Redux and RxJS are. [Give me the TL;DR](https://github.com/angular-redux3/store/blob/main/markdown/quickstart.md).
- Take me to the [API docs](https://angular-redux3.github.io/store).
- [Select](markdown/select.md).
- [Dispatch](https://github.com/angular-redux3/store/blob/main/markdown/dispatch.md).
- [Reducer](markdown/reducer.md).
- [Sub store](markdown/sub-store.md).
- [Middleware](https://github.com/angular-redux3/store/blob/main/markdown/middleware.md).
- [Mocks](markdown/mock.md).

## Plugins

- [Undo](https://github.com/angular-redux3/undo).
- [Sync](https://github.com/angular-redux3/sync).

## Resources

- [Getting started with Redux](https://egghead.io/courses/getting-started-with-redux)
- [Awesome Redux: Community Resources](https://github.com/xgrommx/awesome-redux)

## Hacking on angular-redux/store

Want to hack on angular-redux3/store or any of the related packages? Feel free to do so, but please test your changes before making any PRs.
Here's how to do that:
1.  Write unit tests. You can check that they work by running `ng test`.
2.  Run the linter. If your editor doesn't do it automatically, do it manually with `ng lint`.
