# Automatic news fetching

**When to run:** digests and Bites have no new stories, or `sources.last_fetched_at` is more than two hours old.
**Pre-reqs:** owner access to the Supabase project (`artjvjteengcypxngkgw`). Run the SQL in Dashboard → SQL Editor, or save it to a file and use `npx supabase db query --remote=artjvjteengcypxngkgw -f <file>` (add `--read-only` to only look).
**Estimated time:** 5 minutes

## What runs on the live project

| Job in `cron.job` | When | State since 2026-12-27 | Cost |
|---|---|---|---|
| `ingest-news-hourly` | 7 minutes past each hour | On. Fetches every active source | No AI. About 380 function calls a day |
| `dispatch-deliveries-every-5min` | every 5 minutes | Refused with `401`: it sends only the public key | None now. **Uses the paid AI key once fixed** |

`generate-digest` only writes about articles fetched in the last 24 hours (7 days for a weekly digest) and fetches none itself. Until 2026-12-27 nothing called `ingest` on a schedule, so every digest request ended with "No content to generate from", after charging a credit.

## Steps

1. See which sources are behind.

   ```sql
   select name, category_slug, last_fetched_at, error_count, last_error
   from public.sources where status = 'active' order by last_fetched_at nulls first;
   ```

   One source with an error is that publisher's feed. VentureBeat answers `429` to automated requests. If every source is old, the job is off or failing: carry on.

2. See what the job got back. Replies are kept for about six hours.

   ```sql
   select status_code, left(content, 100) as reply, error_msg, count(*)
   from net._http_response group by 1, 2, 3 order by 4 desc;
   ```

   `401` replies that say "Missing or invalid Authorization header" come from the deliveries job. A `401` from `ingest` means the job's key is missing from Vault.

3. Create the job again. This replaces the one with the same name.

   ```sql
   select cron.schedule('ingest-news-hourly', '7 * * * *', $job$
     select net.http_post(
       url := 'https://artjvjteengcypxngkgw.supabase.co/functions/v1/ingest',
       headers := jsonb_strip_nulls(jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
       )),
       body := jsonb_build_object('source_id', s.id),
       timeout_milliseconds := 30000
     )
     from public.sources s
     where s.status = 'active' and s.feed_url is not null;
   $job$);
   ```

   The job uses the `service_role_key` stored in Vault.

## Sources

Six were added on 2026-12-27: BBC Business, NPR Business and Guardian Business for Business, CNBC Finance and MarketWatch for Finance, NPR Politics for Politics. Check each publisher's terms before the app goes public. To stop using one:

```sql
update public.sources set status = 'paused' where name = 'MarketWatch';
```

## Turn on scheduled deliveries (paid AI)

This writes up to one digest per topic per day, whether or not anyone opens the app. Deliveries that are already due go out in the first run. `dispatch-deliveries` was locked in August 2026 because each call can start many paid generations.

It also only marks push and email deliveries as sent. Nothing in its code sends them.

1. Look at how many are due. To skip the backlog, move them to tomorrow first.

   ```sql
   select count(*) from public.delivery_schedules where enabled and next_run_at <= now();

   update public.delivery_schedules
   set next_run_at = next_run_at + ceil(extract(epoch from now() - next_run_at) / 86400) * interval '1 day'
   where enabled and next_run_at <= now();
   ```

2. Store the key if Vault doesn't have it. Copy `service_role` from Project Settings → API Keys, run this once, then clear the editor. Don't commit it.

   ```sql
   select vault.create_secret('PASTE_SERVICE_ROLE_KEY', 'service_role_key');
   ```

3. Create the job.

   ```sql
   select cron.schedule('dispatch-deliveries-every-5min', '*/5 * * * *', $job$
     select net.http_post(
       url := 'https://artjvjteengcypxngkgw.supabase.co/functions/v1/dispatch-deliveries',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
       ),
       body := '{}'::jsonb,
       timeout_milliseconds := 60000
     );
   $job$);
   ```

This section hasn't been run on the live project.

## Verification

- After the next run (7 minutes past the hour), step 1 shows recent times.
- Make a digest in the app. It should have today's date and new stories. This uses one AI credit per topic.

## Rollback

```sql
select cron.unschedule('ingest-news-hourly');
```
