import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { api, loadUsers } from "./lib";
import { BE_DIR, apiToken, cid, fixtures, loginAs, metaId, mockSends } from "./inbox-helpers";

/**
 * Stop / Resume on the Broadcast page. Runs with the inbox suite's local stack
 * (playwright.inbox.config.ts): every send goes to the mock Meta server.
 */
const USERS = loadUsers();
const ADMIN = USERS.admin;
const TOTAL = 14;
const NAME = `e2e_broadcast_${Date.now()}`;
const jobIds: string[] = [];
let token = "";

test.describe.configure({ mode: "serial" });

async function createJob(request: APIRequestContext, count: number, extra: Record<string, unknown> = {}) {
  const res = await api(request, token, "POST", "/whatsapp/broadcast", {
    template_name: `${NAME}_${jobIds.length}`,
    language: "hi",
    phones: Array.from({ length: count }, (_, i) => cid(i + 1)),
    daily_cap: 250,
    ...extra,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  jobIds.push(res.body.data.job_id);
  return `${NAME}_${jobIds.length - 1}`;
}

const card = (page: Page, name: string) => page.locator("div.rounded-xl.bg-card").filter({ has: page.getByText(name, { exact: true }) });

async function confirm(page: Page, name: "Stop" | "Resume") {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`${name} this broadcast?`);
  await dialog.getByRole("button", { name, exact: true }).click();
  await expect(dialog).toBeHidden();
}

test.beforeAll(async ({ request }) => {
  fixtures("reset"); // the fake numbers' old chats, e.g. a STOP from the inbox suite
  token = await apiToken(request, ADMIN);
});

test.afterAll(() => {
  // Only this run's jobs, by id, in the local database.
  execFileSync(path.join(BE_DIR, "venv/bin/python"), ["-c", `
import asyncio, sys
from bson import ObjectId
from base import cmo
ids = sys.argv[1:]
async def main():
    await cmo.get_collection("whatsapp_broadcast_jobs").delete_many({"_id": {"$in": [ObjectId(i) for i in ids]}})
    await cmo.get_collection("whatsapp_messages").delete_many({"content.broadcast_job_id": {"$in": ids}})
asyncio.run(main())
`, ...jobIds], { cwd: BE_DIR });
});

test("stop a sending broadcast, then resume it: nobody gets it twice", async ({ page, request }) => {
  // Page opened first: the job sends one message a second, so it must still
  // be running when Stop is clicked.
  await loginAs(page, ADMIN);
  await page.goto("/whatsapp/broadcast");
  await expect(page.getByRole("heading", { name: "Broadcasts" })).toBeVisible();
  const name = await createJob(request, TOTAL);
  await page.reload();
  const job = card(page, name);
  await job.getByRole("button", { name: "Stop" }).click();
  await confirm(page, "Stop");
  await expect(job.getByText("paused", { exact: true })).toBeVisible();
  await expect(job).toContainText("Stopped by");
  await expect(job.getByRole("button", { name: "Stop" })).toHaveCount(0);

  const status = async () => (await api(request, token, "GET", `/whatsapp/broadcast/${jobIds[0]}`)).body.data.job;
  const processed = (await status()).processed;
  expect(processed).toBeLessThan(TOTAL);

  await job.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("dialog")).toContainText(`remaining ${TOTAL - processed} patient(s)`);
  await page.screenshot({ path: test.info().outputPath("resume-dialog.png") });
  await confirm(page, "Resume");
  await expect(job.getByText("completed", { exact: true })).toBeVisible({ timeout: 80_000 });
  await expect(job).toContainText(`${TOTAL} / ${TOTAL} processed · ${TOTAL} sent · 0 failed`);
  await expect(job.getByRole("button", { name: /Stop|Resume/ })).toHaveCount(0);
  for (let i = 1; i <= TOTAL; i++) {
    const got = (await mockSends(request, metaId(i))).filter((c) => (c.body.template as { name?: string })?.name === name);
    expect(got, metaId(i)).toHaveLength(1);
  }
});

test("a scheduled broadcast can be stopped before it starts", async ({ page, request }) => {
  const name = await createJob(request, 2, { scheduled_at: Date.now() + 86_400_000 });
  await loginAs(page, ADMIN);
  await page.goto("/whatsapp/broadcast");
  const job = card(page, name);
  await expect(job.getByText("scheduled", { exact: true })).toBeVisible();
  await job.getByRole("button", { name: "Stop" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(job.getByText("scheduled", { exact: true })).toBeVisible();
  await job.getByRole("button", { name: "Stop" }).click();
  await confirm(page, "Stop");
  await expect(job.getByText("paused", { exact: true })).toBeVisible();
});

test("daily limit: says it continues by itself, and can be stopped", async ({ page, request }) => {
  const name = await createJob(request, 3, { daily_cap: 1 });
  await loginAs(page, ADMIN);
  await page.goto("/whatsapp/broadcast");
  const job = card(page, name);
  await expect(job).toContainText("Continues by itself the next day after 11 AM", { timeout: 20_000 });
  await expect(job.getByRole("button", { name: "Resume" })).toBeVisible();
  await job.screenshot({ path: test.info().outputPath("daily-limit.png") });
  await job.getByRole("button", { name: "Stop" }).click();
  await confirm(page, "Stop");
  await expect(job).toContainText("Stopped by");
  await expect(job).not.toContainText("Continues by itself");
});
