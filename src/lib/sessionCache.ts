/** Bounded memory only. Account/role changes discard every cached value. */
export class SessionCache<T> {
  private scope = '';
  private values = new Map<string, T>();
  constructor(private limit = 40) {}
  private enter(scope: string) {
    if (this.scope !== scope) {this.values.clear(); this.scope = scope;}
  }
  get(scope: string, key: string): T | undefined {
    this.enter(scope);
    const value = this.values.get(key);
    if (value !== undefined) {this.values.delete(key); this.values.set(key, value);}
    return value;
  }
  set(scope: string, key: string, value: T) {
    // A late response from an old account must not replace the new account's cache.
    if (this.scope !== scope) return;
    this.values.delete(key); this.values.set(key, value);
    while (this.values.size > this.limit) this.values.delete(this.values.keys().next().value!);
  }
}
