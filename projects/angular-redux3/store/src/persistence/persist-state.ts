import { AbstractStore } from '../abstract/store.abstract';

export interface StateStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export interface PersistedStateEnvelope<State> {
    version: number;
    state: State;
}

export interface PersistStateOptions<RootState, PersistedState = RootState> {
    key: string;
    version: number;
    /** Omit storage on the server to disable persistence safely. */
    storage?: StateStorage;
    /** Select a subset of root state to persist. */
    select?: (state: RootState) => PersistedState;
    /** Merge persisted state into the configured initial state. */
    merge?: (initialState: RootState, persistedState: PersistedState) => RootState;
    /** Migrate stored state from its recorded version to the current version. */
    migrate?: (state: unknown, fromVersion: number, toVersion: number) => PersistedState;
    serialize?: (envelope: PersistedStateEnvelope<PersistedState>) => string;
    deserialize?: (serialized: string) => PersistedStateEnvelope<PersistedState>;
}

function defaultMerge<RootState>(initialState: RootState, persistedState: unknown): RootState {
    if (
        initialState !== null
        && typeof initialState === 'object'
        && persistedState !== null
        && typeof persistedState === 'object'
        && !Array.isArray(initialState)
        && !Array.isArray(persistedState)
    ) {
        return { ...initialState, ...persistedState } as RootState;
    }

    return persistedState as RootState;
}

function defaultDeserialize<State>(serialized: string): PersistedStateEnvelope<State> {
    const value: unknown = JSON.parse(serialized);
    if (value === null || typeof value !== 'object') {
        throw new Error('Persisted state must contain a numeric version and state.');
    }

    const envelope = value as Record<string, unknown>;
    if (
        !('version' in envelope)
        || !('state' in envelope)
        || typeof envelope['version'] !== 'number'
        || !Number.isInteger(envelope['version'])
        || envelope['version'] < 0
    ) {
        throw new Error('Persisted state must contain a numeric version and state.');
    }

    return value as PersistedStateEnvelope<State>;
}

/**
 * Restores persisted state, applying a versioned migration when necessary.
 * Without a storage adapter (for example during SSR), the initial state is
 * returned unchanged.
 */
export function restorePersistedState<RootState, PersistedState = RootState>(
    initialState: RootState,
    options: PersistStateOptions<RootState, PersistedState>,
): RootState {
    if (!Number.isInteger(options.version) || options.version < 0) {
        throw new Error('Persisted state version must be a non-negative integer.');
    }

    if (!options.storage) {
        return initialState;
    }

    const serialized = options.storage.getItem(options.key);
    if (serialized === null) {
        return initialState;
    }

    const envelope = options.deserialize
        ? options.deserialize(serialized)
        : defaultDeserialize<PersistedState>(serialized);

    if (!Number.isInteger(envelope.version) || envelope.version < 0) {
        throw new Error('Persisted state version must be a non-negative integer.');
    }

    if (envelope.version > options.version) {
        throw new Error(
            `Persisted state version ${envelope.version} is newer than supported version ${options.version}.`,
        );
    }

    const persistedState = envelope.version === options.version
        ? envelope.state
        : options.migrate
            ? options.migrate(envelope.state, envelope.version, options.version)
            : (() => {
                throw new Error(
                    `Persisted state version ${envelope.version} requires a migration to version ${options.version}.`,
                );
            })();

    return options.merge
        ? options.merge(initialState, persistedState)
        : defaultMerge(initialState, persistedState);
}

/**
 * Persists the current selected state and subsequent store updates.
 * Pass no storage on the server; no browser global is accessed by this helper.
 */
export function persistStore<RootState, PersistedState = RootState>(
    store: AbstractStore<RootState>,
    options: PersistStateOptions<RootState, PersistedState>,
): () => void {
    if (!Number.isInteger(options.version) || options.version < 0) {
        throw new Error('Persisted state version must be a non-negative integer.');
    }

    if (!options.storage) {
        return () => undefined;
    }

    const save = () => {
        const state = store.getState();
        const envelope: PersistedStateEnvelope<PersistedState> = {
            version: options.version,
            state: options.select ? options.select(state) : state as unknown as PersistedState,
        };
        options.storage!.setItem(
            options.key,
            options.serialize ? options.serialize(envelope) : JSON.stringify(envelope),
        );
    };

    save();
    return store.subscribe(save);
}
