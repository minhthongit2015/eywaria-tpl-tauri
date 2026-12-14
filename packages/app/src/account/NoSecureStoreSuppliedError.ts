/** The shell has not supplied the secure store session resumption keeps its credential in. */
export class NoSecureStoreSuppliedError extends Error {
  readonly code = 'NO_SECURE_STORE_SUPPLIED';

  constructor(storeOfShell: string) {
    super(
      `No secure store is supplied for session resumption: implement \`secureStoreOfShell\` over ${storeOfShell}. Until then nothing is kept, and the person signs in again at each start.`,
    );
    this.name = 'NoSecureStoreSuppliedError';
  }
}
