import { readFile } from "node:fs/promises";
import { equal, rejects } from "node:assert/strict";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const admin = "00000000-0000-4000-8000-000000000003";
const convo = "00000000-0000-4000-8000-000000000004";
const migration = new URL(
  "../supabase/migrations/20261203000000_mindaura.sql",
  import.meta.url,
);

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users values ('${first}'), ('${second}'), ('${admin}');
  `);
  await db.exec(await readFile(migration, "utf8"));
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/20261203001000_articles_and_retention.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.query("insert into public.user_roles values ($1, 'admin')", [admin]);
});

after(async () => db.close());

async function as(actor, action) {
  await db.exec(actor ? "set role authenticated" : "set role anon");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    actor ?? "",
  ]);
  try {
    return await action();
  } finally {
    await db.exec("reset role");
  }
}
const query = (sql, params) => db.query(sql, params);
const scalar = async (sql, params) =>
  Object.values((await query(sql, params)).rows[0])[0];

test("anonymous access cannot read sensitive records or claim AI quotas", async () => {
  await as(null, async () => {
    for (const table of [
      "conversations",
      "checkins",
      "preferences",
      "contact_messages",
      "audit_events",
    ]) {
      await rejects(() => query(`select * from public.${table}`), {
        code: "42501",
      });
    }
    await rejects(() => query("select public.claim_ai_request()"), {
      code: "42501",
    });
  });
});
test("users cannot self-assign administrative roles or impersonate a record owner", async () => {
  await as(first, async () => {
    equal(await scalar("select public.is_admin()"), false);
    await rejects(
      () =>
        query("insert into public.user_roles values ($1, 'admin')", [first]),
      { code: "42501" },
    );
    await rejects(
      () =>
        query("insert into public.preferences (user_id) values ($1)", [second]),
      { code: "42501" },
    );
  });
});
test("storage requires consent, and account users including administrators see only their own wellness records", async () => {
  await as(first, async () => {
    await rejects(
      () =>
        query(
          "insert into public.conversations(title) values ('before consent')",
        ),
      { code: "42501" },
    );
    await rejects(
      () =>
        query(
          "insert into public.checkins(day,mood,stress,energy) values ('2026-12-01',5,5,5)",
        ),
      { code: "42501" },
    );
    await query(
      "insert into public.preferences(ai_consent_version, save_chats, wellness_consent) values ('2026-12-03',true,true)",
    );
    await query(
      "insert into public.conversations(id,title) values ($1,'Private')",
      [convo],
    );
    await query(
      "insert into public.checkins(day,mood,stress,energy) values ('2026-12-01',5,5,5)",
    );
    equal(await scalar("select count(*)::int from public.conversations"), 1);
    await rejects(
      () =>
        query(
          "insert into public.checkins(day,mood,stress,energy) values ('2026-12-01',5,5,5)",
        ),
      { code: "23505" },
    );
  });
  for (const actor of [second, admin]) {
    await as(actor, async () => {
      equal(await scalar("select count(*)::int from public.conversations"), 0);
      equal(await scalar("select count(*)::int from public.checkins"), 0);
      equal(await scalar("select count(*)::int from public.preferences"), 0);
      equal(
        (await query("delete from public.conversations where id = $1", [convo]))
          .affectedRows,
        0,
      );
    });
  }
});
test("AI quotas are account-scoped and stop after four claims in a minute", async () => {
  await as(first, async () => {
    for (let repeat = 0; repeat < 4; repeat++)
      equal(await scalar("select public.claim_ai_request()"), true);
    equal(await scalar("select public.claim_ai_request()"), false);
  });
  await as(second, async () =>
    equal(await scalar("select public.claim_ai_request()"), false),
  );
});
test("contact submit is rate limited and cross-account management is rejected", async () => {
  await as(second, async () => {
    equal(
      await scalar(
        "select public.submit_contact('Question', 'Can I set a reminder?')",
      ),
      true,
    );
    equal(
      await scalar(
        "select public.submit_contact('Second question', 'Can I send another message?')",
      ),
      false,
    );
  });
  const id = await scalar("select id from public.contact_messages");
  await as(first, async () => {
    equal(await scalar("select count(*)::int from public.contact_messages"), 0);
    equal(
      await scalar("select public.manage_contact($1, 'read')", [id]),
      false,
    );
    equal(await scalar("select count(*)::int from public.audit_events"), 0);
  });
  await as(admin, async () => {
    equal(await scalar("select public.is_admin()"), true);
    equal(await scalar("select public.manage_contact($1, 'read')", [id]), true);
    equal(
      await scalar("select read from public.contact_messages where id = $1", [
        id,
      ]),
      true,
    );
    equal(
      await scalar("select action from public.audit_events"),
      "contact.read",
    );
  });
});
test("consent withdrawal blocks update and API quota without preventing deletion", async () => {
  await as(first, async () => {
    await query(
      "update public.preferences set save_chats=false, ai_consent_version=null, wellness_consent=false",
    );
    await rejects(
      () =>
        query("update public.conversations set title='Changed' where id=$1", [
          convo,
        ]),
      { code: "42501" },
    );
    await rejects(() => query("update public.checkins set mood=9"), {
      code: "42501",
    });
    equal(await scalar("select public.claim_ai_request()"), false);
    equal(
      (await query("delete from public.conversations where id=$1", [convo]))
        .affectedRows,
      1,
    );
  });
});
test("deleting the account removes dependent storage and usage", async () => {
  await query("delete from auth.users where id=$1", [first]);
  for (const table of [
    "public.preferences",
    "public.checkins",
    "private.usage",
  ]) {
    equal(
      await scalar(`select count(*)::int from ${table} where user_id=$1`, [
        first,
      ]),
      0,
    );
  }
});

test("only administrators can publish, and anonymous visitors see published articles only", async () => {
  const article =
    "null, 'fixture-article', 'Fixture article', 'Sleep', 'An original educational example.', 'A long article used solely by the database fixture.', 'WHO', 'https://www.who.int/', false";
  await as(second, async () => {
    equal(await scalar("select public.write_article(" + article + ")"), null);
    await rejects(
      () => query("update public.articles set published_at=now()"),
      { code: "42501" },
    );
  });
  const id = await as(admin, async () =>
    scalar("select public.write_article(" + article + ")"),
  );
  await as(null, async () =>
    equal(await scalar("select count(*)::int from public.articles"), 0),
  );
  await as(admin, async () =>
    equal(
      await scalar(
        "select public.write_article($1, " +
          article.slice(6).replace(/false$/, "true") +
          ")",
        [id],
      ),
      id,
    ),
  );
  await as(null, async () =>
    equal(await scalar("select count(*)::int from public.articles"), 1),
  );
});
