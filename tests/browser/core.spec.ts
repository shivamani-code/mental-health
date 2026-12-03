import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";

const password = "Fixture-user-pass";
async function auth(
  page: Page,
  email = "regular@example.test",
  secret = password,
) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Your wellness dashboard" }),
  ).toBeVisible();
}

async function startChat(page: Page, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password (at least 12 characters)").fill(password);
  await page.getByLabel("I am at least 18.").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("Check your inbox");
  await auth(page, email);
  await page.goto("/#chat");
  await page.getByLabel("I agree to this AI processing.").check();
  await page.getByRole("button", { name: "Continue to chat" }).click();
  await expect(page.getByLabel("Message Aura")).toBeVisible();
}

test("all public routes render and private data is gated", async ({ page }) => {
  test.setTimeout(80000);
  await page.emulateMedia({ colorScheme: "dark" });
  for (const [path, heading] of [
    ["/", "Make space for how you feel."],
    ["/blog", "Wellness library"],
    ["/article/a-grounding-break", "Take a grounding break"],
    ["/privacy", "Privacy information"],
    ["/terms", "Terms of service"],
    ["/disclaimer", "AI and medical disclaimer"],
    ["/cookies", "Cookies and browser storage"],
    ["/guidelines", "Community guidelines"],
    ["/data-deletion", "Data deletion"],
    ["/face-mood", "Facial expression estimates"],
    ["/video-session", "Camera and voice session"],
    ["/signup", "Create an account"],
    ["/login", "Welcome back"],
    ["/reset-password", "Set a new password"],
    ["/dashboard", "Your wellness dashboard"],
    ["/account", "Account settings"],
    ["/admin", "Administration"],
  ]) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), path).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 12000 });
  }
  await expect(page.getByText("Sign in to continue.")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Contact inbox" }),
  ).toHaveCount(0);
  const missing = await page.goto("/missing-page");
  expect(missing?.status()).toBe(404);
  await expect(page.getByText("Page not found")).toBeVisible();
});

test("library filtering, breathing controls and theme work", async ({
  page,
}) => {
  await page.goto("/blog");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(
    page.getByRole("link", { name: "A check-in you can repeat" }),
  ).toBeVisible();
  await page.getByLabel("Category").selectOption("Sleep");
  await page.getByRole("link", { name: "Make room for sleep" }).click();
  await expect(
    page.getByRole("heading", { name: "Make room for sleep" }),
  ).toBeVisible();
  await page.goto("/#tools");
  await page.getByRole("button", { name: "Start breathing" }).click();
  await expect(page.getByText("Inhale", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText("64s remaining")).toBeVisible();
  const root = page.locator("html");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(root).toHaveClass(/dark/);
  await page.reload();
  await expect(root).toHaveClass(/dark/);
});

test("camera denial leaves a usable page and text fallback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          throw new DOMException("Denied for fixture", "NotAllowedError");
        },
      },
    });
  });
  await page.goto("/video-session");
  await page.getByRole("button", { name: "Turn camera on" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Camera permission was denied",
  );
  await expect(
    page.getByRole("heading", { name: "Talk with Aura" }),
  ).toBeVisible();
});

test("production endpoints serve health and reject invalid chat requests", async ({
  request,
}) => {
  expect((await request.get("/healthz")).status()).toBe(200);
  const shell = await request.get("/");
  const policy = shell.headers()["content-security-policy"];
  expect(policy).toContain("frame-ancestors");
  const nonce = /nonce-([a-z0-9+/=]+)/i.exec(policy)?.[1];
  expect(nonce).toBeTruthy();
  expect(await shell.text()).toContain('nonce="' + nonce + '"');
  expect(
    (await request.get("/")).headers()["content-security-policy"],
  ).not.toBe(policy);
  expect((await request.get("/api/chat")).status()).toBe(405);
  expect(
    (
      await request.post("/api/chat", { data: { messages: "invalid" } })
    ).status(),
  ).toBe(400);
  const valid = {
    messages: [{ role: "user", content: "hello" }],
    persona: "friend",
    language: "English",
  };
  expect((await request.post("/api/chat", { data: valid })).status()).toBe(401);
  expect(
    (
      await request.post("/api/chat", {
        data: valid,
        headers: { Authorization: "Bearer fixture-not-a-real-token" },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/chat", {
        data: valid,
        headers: { "Sec-Fetch-Site": "cross-site" },
      })
    ).status(),
  ).toBe(403);
});

test("account chat streams, stops, recovers, saves, renames and deletes", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Extended fixture workflow runs once on desktop Chromium.",
  );
  await startChat(page, "chat-browser@example.test");
  await page.getByLabel("Conversation style").selectOption("friend");
  await page.getByText("Settings saved.", { exact: true }).waitFor();
  await page.getByLabel("Requested reply language").selectOption("Hinglish");
  await expect(page.getByLabel("Requested reply language")).toHaveValue(
    "Hinglish",
  );
  const saveHistory = page.getByLabel("Save future replies to my account");
  await saveHistory.click();
  await expect(saveHistory).toBeChecked();
  const input = page.getByLabel("Message Aura");
  await page.evaluate(() => {
    class DeniedRecognition {
      onerror?: (event: { error: string }) => void;
      start() {
        queueMicrotask(() => this.onerror?.({ error: "not-allowed" }));
      }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: DeniedRecognition,
    });
  });
  await page.getByRole("button", { name: "Start dictation" }).click();
  await expect(
    page.getByText("Microphone permission was denied. You can still type."),
  ).toBeVisible();
  await input.fill("slow-reply");
  await page
    .locator("#chat")
    .getByRole("button", { name: "Send message" })
    .click();
  await expect(
    page.getByText("Let’s take one moment at a time.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Stop generation" }).click();
  await expect(page.getByRole("button", { name: "Retry reply" })).toBeVisible();
  await page.getByRole("button", { name: "Retry reply" }).click();
  await expect(
    page.getByRole("button", { name: "Regenerate reply" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Regenerate reply" }).click();
  await expect(
    page.getByRole("button", { name: "Rename", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByLabel("Conversation title").fill("Daily reset");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Conversation renamed.")).toBeVisible();
  await page.reload();
  await page
    .getByLabel("Saved conversations")
    .selectOption({ label: "Daily reset" });
  await expect(page.getByRole("button", { name: "Copy reply" })).toBeVisible();
  await page.getByRole("button", { name: "Delete conversation" }).click();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(page.getByText("Conversation deleted.")).toBeVisible();
  await input.fill("drop-stream");
  await page
    .locator("#chat")
    .getByRole("button", { name: "Send message" })
    .click();
  await expect(
    page.getByText("Aura could not finish this reply. You can try again."),
  ).toBeVisible();
  await input.fill("I just want everything to be over.");
  await page
    .locator("#chat")
    .getByRole("button", { name: "Send message" })
    .click();
  await expect(
    page.getByRole("link", { name: "Open emergency resources" }),
  ).toBeVisible();
  if (process.env.MINDAURA_CAPTURE) {
    await mkdir("visual-evidence", { recursive: true });
    for (const width of [390, 820, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.locator("#chat").screenshot({
        path: "visual-evidence/chat-authenticated-" + width + ".png",
        style: "header { visibility: hidden !important; }",
      });
    }
  }
});

test("check-ins, reminders, account export and deletion work with synthetic records", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Extended fixture workflow runs once on desktop Chromium.",
  );
  await startChat(page, "wellness-browser@example.test");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Allow check-in storage" }).click();
  await page.getByLabel("Journal note").fill("A short walk helped.");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("A short walk helped.")).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Journal note").fill("Edited journal entry.");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Edited journal entry.")).toBeVisible();
  if (process.env.MINDAURA_CAPTURE) {
    await mkdir("visual-evidence", { recursive: true });
    for (const width of [390, 820, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: "visual-evidence/dashboard-authenticated-" + width + ".png",
        fullPage: true,
      });
    }
  }
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete this check-in" }).click();
  await expect(
    page.getByText("No check-ins in this date range."),
  ).toBeVisible();
  await page.getByLabel("Reminder time").fill("19:30");
  await page.getByRole("button", { name: "Enable reminder" }).click();
  await expect(page.getByText("Reminder enabled for 19:30.")).toBeVisible();
  await page.getByRole("button", { name: "Disable reminder" }).click();
  await expect(page.getByText("Reminders are off.")).toBeVisible();
  await page.goto("/account");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my data" }).click();
  expect((await downloaded).suggestedFilename()).toBe("mindaura-data.json");
  await page
    .getByRole("button", { name: "Delete account", exact: true })
    .click();
  await page.getByLabel("Confirm current password").fill(password);
  await page
    .getByRole("button", { name: "Permanently delete account" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Make space for how you feel." }),
  ).toBeVisible();
  await page.goto("/account");
  await expect(page.getByText("Sign in to manage your account.")).toBeVisible();
});

test("contact inbox and audited administration require the administrator role", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Extended fixture workflow runs once on desktop Chromium.",
  );
  await auth(page);
  await page.goto("/admin");
  await expect(
    page.getByText("Administrator access is required."),
  ).toBeVisible();
  await page.goto("/#contact");
  await page
    .getByLabel("Subject", { exact: true })
    .fill("Browser inbox fixture");
  await page
    .getByLabel("Message", { exact: true })
    .fill("How do I reset my reminder?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Message received.")).toBeVisible();
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await auth(page, "admin@example.test", "Fixture-admin-pass");
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Browser inbox fixture" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark read" }).click();
  await expect(page.getByText("contact.read")).toBeVisible();
  await page.getByRole("button", { name: "Delete message" }).click();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(page.getByText("No matching messages.")).toBeVisible();
  await page.getByLabel("URL slug").fill("fixture-journal-article");
  await page
    .getByLabel("Title", { exact: true })
    .fill("Fixture journal article");
  await page.getByLabel("Category", { exact: true }).fill("Reflection");
  await page
    .getByLabel("Summary")
    .fill("A short example for the isolated browser test.");
  await page.getByLabel("Source name").fill("World Health Organization");
  await page.getByLabel("Source HTTPS URL").fill("https://www.who.int/");
  await page
    .getByLabel("Article text")
    .fill(
      "This synthetic article exists only to test the publishing workflow.",
    );
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
  expect(
    (await page.request.get("/article/fixture-journal-article")).status(),
  ).toBe(404);
  await page
    .getByLabel("Choose an article")
    .selectOption({ label: "Fixture journal article (draft)" });
  await page.getByRole("button", { name: "Publish article" }).click();
  await expect(
    page.getByText("Article published.", { exact: true }),
  ).toBeVisible();
  await page.goto("/article/fixture-journal-article");
  await expect(
    page.getByRole("heading", { name: "Fixture journal article" }),
  ).toBeVisible();
});

test("responsive layout, accessibility and screenshots", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Width matrix and visual evidence are collected on desktop Chromium.",
  );
  test.setTimeout(150000);
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  for (const width of [
    320, 360, 375, 390, 414, 768, 820, 1024, 1280, 1440, 1920,
  ]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `landing at ${width}px`,
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  await mkdir("test-results", { recursive: true });
  await writeFile(
    "test-results/axe.json",
    JSON.stringify(axe.violations, null, 2),
  );
  expect(
    axe.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    })),
  ).toEqual([]);
  if (!process.env.MINDAURA_CAPTURE) return;
  await mkdir("visual-evidence", { recursive: true });
  for (const [name, path] of [
    ["landing", "/"],
    ["library", "/blog"],
    ["article", "/article/a-grounding-break"],
    ["login", "/login"],
    ["signup", "/signup"],
    ["reset", "/reset-password"],
    ["privacy", "/privacy"],
    ["dashboard", "/dashboard"],
    ["account", "/account"],
    ["admin", "/admin"],
    ["camera", "/video-session"],
    ["expression", "/face-mood"],
    ["terms", "/terms"],
    ["disclaimer", "/disclaimer"],
    ["guidelines", "/guidelines"],
    ["cookies", "/cookies"],
    ["deletion", "/data-deletion"],
  ]) {
    for (const [mode, width] of [
      ["mobile", 390],
      ["tablet", 820],
      ["desktop", 1440],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${name} at ${width}px`,
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: `visual-evidence/${name}-${mode}-light.png`,
        fullPage: true,
        animations: "disabled",
      });
      if (
        await page.getByRole("button", { name: "Switch to dark theme" }).count()
      ) {
        await page
          .getByRole("button", { name: "Switch to dark theme" })
          .click();
        await expect(page.locator("html")).toHaveClass(/dark/);
        await page.screenshot({
          path: `visual-evidence/${name}-${mode}-dark.png`,
          fullPage: true,
          animations: "disabled",
        });
        await page
          .getByRole("button", { name: "Switch to light theme" })
          .click();
      }
    }
  }
});
