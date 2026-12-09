/**
 * A tiny in-memory stand-in for the Supabase query builder, for unit tests.
 *
 * Every `from(table)` call starts a query that records its operation and
 * filters. When the query is awaited, the test's `respond` function decides
 * what `{ data, error }` comes back, and the finished query is kept in `log`
 * so tests can assert on what was written.
 */
export type Query = {
  table: string;
  op: 'select' | 'insert' | 'update' | 'delete';
  columns?: string;
  payload?: unknown;
  filters: { kind: string; column: string; value: unknown }[];
  single: boolean;
};

export type Response = { data: unknown; error: { message: string } | null };
export type Responder = (q: Query) => Partial<Response> | undefined;

export function createFakeSupabase() {
  const log: Query[] = [];
  let responder: Responder = () => undefined;

  function from(table: string) {
    const q: Query = { table, op: 'select', filters: [], single: false };
    const filter = (kind: string) => (column: string, value?: unknown) => {
      q.filters.push({ kind, column, value });
      return builder;
    };
    const builder = {
      select(columns?: string) {
        // `.insert(...).select('id')` keeps the insert op.
        if (q.op === 'select') q.columns = columns;
        return builder;
      },
      insert(payload: unknown) { q.op = 'insert'; q.payload = payload; return builder; },
      update(payload: unknown) { q.op = 'update'; q.payload = payload; return builder; },
      delete() { q.op = 'delete'; return builder; },
      eq: filter('eq'),
      is: filter('is'),
      in: filter('in'),
      gte: filter('gte'),
      lt: filter('lt'),
      order: filter('order'),
      limit: (n: number) => filter('limit')('', n),
      single() { q.single = true; return builder; },
      maybeSingle() { q.single = true; return builder; },
      then<T>(resolve: (r: Response) => T, reject?: (e: unknown) => T) {
        try {
          log.push(q);
          const r = responder(q) ?? {};
          return Promise.resolve({ data: r.data ?? null, error: r.error ?? null }).then(resolve, reject);
        } catch (e) {
          return Promise.reject(e).then(resolve, reject);
        }
      },
    };
    return builder;
  }

  return {
    client: { from },
    log,
    respond(fn: Responder) { responder = fn; },
    reset() { log.length = 0; responder = () => undefined; },
    /** Queries on a table with a given operation, in the order they ran. */
    queries(table: string, op?: Query['op']) {
      return log.filter((q) => q.table === table && (!op || q.op === op));
    },
  };
}

export const hasFilter = (q: Query, kind: string, column: string, value?: unknown) =>
  q.filters.some((f) => f.kind === kind && f.column === column && (value === undefined || JSON.stringify(f.value) === JSON.stringify(value)));
