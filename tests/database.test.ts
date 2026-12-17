import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { it, expect, beforeAll, afterAll } from "vitest";
const pg = new PGlite();
async function scalar(sql: string) {
  return (await pg.query<{ result: unknown }>("select " + sql + " as result"))
    .rows[0]?.result;
}
beforeAll(async () => {
  await pg.exec(
    "create role anon; create role authenticated; create role service_role bypassrls;",
  );
  await pg.exec(readFileSync("supabase/migrations/001_foundation.sql", "utf8"));
}, 30000);
afterAll(async () => {
  await pg.close();
});
it("denies direct reads and privileged functions to browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await pg.exec("set role " + role);
    try {
      await expect(pg.query("select * from public.leads")).rejects.toThrow(
        /permission denied/,
      );
      await expect(pg.query("select * from public.reports")).rejects.toThrow(
        /permission denied/,
      );
      await expect(scalar("public.reserve_llm(1)")).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await pg.exec("reset role");
    }
  }
});
it("rejects invalid amounts and blocks any reservation above the daily ceiling", async () => {
  await pg.exec("begin; set local role service_role");
  try {
    expect(await scalar("public.reserve_llm(-5)")).toBeNull();
    expect(await scalar("public.reserve_llm(5000001)")).toBeNull();
    expect(await scalar("public.reserve_llm(5000000)")).toBeTruthy();
    expect(await scalar("public.reserve_llm(1)")).toBeNull();
  } finally {
    await pg.exec("rollback");
  }
});
it("releases verified unused budget exactly once", async () => {
  await pg.exec("begin; set local role service_role");
  try {
    const id = await scalar("public.reserve_llm(5000000)");
    expect(await scalar(`public.settle_llm('${id}',5000001)`)).toBe(false);
    expect(await scalar(`public.settle_llm('${id}',4000000)`)).toBe(true);
    expect(await scalar(`public.settle_llm('${id}',0)`)).toBe(false);
    expect(await scalar("public.reserve_llm(1000001)")).toBeNull();
    expect(await scalar("public.reserve_llm(1000000)")).toBeTruthy();
  } finally {
    await pg.exec("rollback");
  }
});
it("enforces the window and keeps lead and intake counters separate", async () => {
  await pg.exec("begin; set local role service_role");
  try {
    const result = await pg.query(
      "select public.take_request(scope, repeat('a',64),1) as ok from (values ('lead'),('lead'),('intake')) as v(scope)",
    );
    expect(result.rows).toEqual([{ ok: true }, { ok: false }, { ok: true }]);
  } finally {
    await pg.exec("rollback");
  }
});
it("rejects invalid spend and enforces report ownership of lines", async () => {
  await expect(
    pg.exec(
      "insert into public.reports(catalogue_checked,engine_version,current_micros,optimized_micros) values(current_date,'test',1,2)",
    ),
  ).rejects.toThrow(/check constraint/);
  await expect(
    pg.exec(
      "insert into public.report_lines values(gen_random_uuid(),0,'id',1,1,1,'chat','general',0,0,1,1,'{}')",
    ),
  ).rejects.toThrow(/foreign key/);
});
it("audits RLS and grants across all migration objects", async () => {
  const [tables, functions] = await pg.exec(
    readFileSync("supabase/tests/verify.sql", "utf8"),
  );
  expect(tables?.rows).toHaveLength(6);
  for (const row of tables!.rows)
    expect(row).toMatchObject({
      rls: true,
      anon_read: false,
      authenticated_read: false,
    });
  expect(functions?.rows).toHaveLength(3);
  for (const row of functions!.rows)
    expect(row).toMatchObject({
      anon_execute: false,
      authenticated_execute: false,
      server_execute: true,
    });
});
