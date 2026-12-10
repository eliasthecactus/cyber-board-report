import { readFileSync, statSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Fail the test on CSP violations or uncaught errors. */
function watchForErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /Content Security Policy|Refused to/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  return errors;
}

async function createReport(page: Page, quarter = "Q3", year = "2026") {
  await page.goto("./");
  await page.getByRole("button", { name: "Create report" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Create New Report" });
  await dialog.getByLabel("Quarter").selectOption(quarter);
  await dialog.getByLabel("Year").fill(year);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/#\/editor\//);
}

test("create, edit, preview and export a report", async ({ page }) => {
  const errors = watchForErrors(page);
  await createReport(page);

  await page.getByRole("button", { name: "Executive Summary" }).click();
  const summary = page.getByLabel("Summary:");
  await summary.fill("Risk posture improved; phishing remains the top concern.");

  // Navigate away immediately: the pending edit must still be saved.
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page).toHaveURL(/#\/slides\//);
  await page.getByRole("button", { name: "Go to slide 2" }).click();
  await expect(page.getByText("phishing remains the top concern")).toBeVisible();

  // Hiding empty slides leaves the title and executive summary.
  await page.getByLabel("Hide empty slides").check();
  await expect(page.getByRole("button", { name: /Go to slide/ })).toHaveCount(2);

  await page.getByRole("button", { name: "Export" }).click();
  const pptxDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /PowerPoint/ }).click();
  expect((await pptxDownload).suggestedFilename()).toBe("q3-2026-board-report.pptx");

  await page.getByRole("button", { name: "Export" }).click();
  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /PDF image/ }).click();
  const pdf = await pdfDownload;
  expect(pdf.suggestedFilename()).toBe("q3-2026-board-report.pdf");
  // Two rendered slides. A capture that misses the slide still gives a valid PDF, of blank pages of 2 kB each.
  expect(statSync(await pdf.path()).size).toBeGreaterThan(40_000);

  expect(errors).toEqual([]);
});

test("build a board brief from report data, rearrange it and export it", async ({ page }) => {
  const errors = watchForErrors(page);
  await createReport(page);

  await page.getByRole("button", { name: "Top Risks" }).click();
  await page.getByRole("button", { name: "Add Risk" }).click();
  await page.getByLabel("Risk name").fill("Ransomware exposure");
  await page.getByLabel("Mitigation").fill("Offline backups");
  await page.getByRole("button", { name: "Back to dashboard" }).click();

  await page.getByRole("button", { name: "Board brief: Q3 2026" }).click();
  await expect(page).toHaveURL(/#\/brief\//);
  await page.getByRole("button", { name: /default template/ }).click();

  // Data blocks show the report's data.
  const canvas = page.getByRole("group", { name: /Slide \d layout/ });
  await expect(canvas.getByRole("cell", { name: "Ransomware exposure" })).toBeVisible();
  await expect(canvas.getByRole("cell", { name: "Offline backups" })).toBeVisible();

  // The look can be changed for the whole brief and is kept.
  await page.getByRole("radio", { name: /Daylight/ }).check({ force: true });
  await expect(page.getByText("Saved").first()).toBeVisible();

  // Add a slide with a block of your own and move it with the keyboard.
  await page.getByRole("button", { name: "Add slide" }).click();
  await page.getByRole("button", { name: "Free text" }).click();
  await page.getByLabel("Text", { exact: true }).fill("Assessment by the CISO");
  const block = canvas.getByRole("button", { name: "Free text", exact: true });
  await block.press("ArrowRight");
  await block.press("Shift+ArrowDown");
  await expect(page.getByText("Saved").first()).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Go to slide 4" }).click();
  await expect(canvas.getByText("Assessment by the CISO")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Daylight/ })).toBeChecked();

  // The vector PDF goes through the print dialog, which can't run in a test.
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printedSlides = String(document.querySelectorAll(".print-slide").length);
    };
  });
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("button", { name: /selectable text/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed-slides", "4");

  await page.getByRole("button", { name: "Export" }).click();
  await expect(page.getByRole("button", { name: /PowerPoint/ })).toHaveCount(0);
  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /PDF image/ }).click();
  expect((await pdfDownload).suggestedFilename()).toBe("q3-2026-board-brief.pdf");

  expect(errors).toEqual([]);
});

test("edits survive a reload and deletes can be undone", async ({ page }) => {
  await createReport(page, "Q1", "2027");
  await page.getByLabel("Report Title").fill("Resilience review");
  await page.getByRole("button", { name: "Back to dashboard" }).click();
  await expect(page).toHaveURL(/#\/$/);

  await page.reload();
  const card = page.getByRole("heading", { name: "Q1 2027", exact: true });
  await expect(card).toBeVisible();
  await page.getByRole("button", { name: "Edit: Q1 2027" }).click();
  await expect(page.getByLabel("Report Title")).toHaveValue("Resilience review");
  await page.getByRole("button", { name: "Back to dashboard" }).click();

  await page.getByRole("button", { name: "More actions: Q1 2027" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card).toBeVisible();
});

test("dialogs are keyboard accessible", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Create report" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Create New Report" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Quarter")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("KPI explanations get their own slide before the KPIs", async ({ page }) => {
  await createReport(page, "Q2", "2026");
  await page.getByRole("button", { name: "KPIs", exact: true }).click();
  await page.getByRole("button", { name: "Add KPI" }).click();
  await page.getByLabel("KPI name").fill("Patch rate");
  await expect(page.getByLabel("Explanation")).toHaveCount(0);

  await page.getByLabel("Explain KPIs").check();
  await page.getByLabel("Explanation").fill("Share of systems patched within 30 days.");

  await page.getByRole("button", { name: "Preview" }).click();
  await page.getByLabel("Hide empty slides").check();
  await expect(page.getByRole("button", { name: /Go to slide/ })).toHaveCount(3);
  await page.getByRole("button", { name: "Go to slide 2" }).click();
  await expect(page.getByText("Share of systems patched within 30 days.")).toBeVisible();
});

test("importing a backup asks before replacing a different report for the same quarter", async ({ page }) => {
  await createReport(page, "Q4", "2025");
  await page.getByLabel("Report Title").fill("Original");
  await page.getByRole("button", { name: "Back to dashboard" }).click();

  await page.getByRole("button", { name: "Backup", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("dialog").getByRole("button", { name: "Export" }).click();
  const backup = await (await download).path();

  // Re-importing an identical report needs no decision.
  const importFile = async () => {
    await page.getByLabel("Import", { exact: true }).setInputFiles(backup);
    await page.getByRole("dialog", { name: "Import Backup" }).getByRole("button", { name: "Import" }).click();
  };
  await importFile();
  await expect(page.getByText("1 identical report was already there.")).toBeVisible();

  await page.getByRole("button", { name: "Edit: Q4 2025" }).click();
  await page.getByLabel("Report Title").fill("Changed");
  await page.getByRole("button", { name: "Back to dashboard" }).click();

  await importFile();
  const conflicts = page.getByRole("dialog", { name: "Reports already exist" });
  await conflicts.getByLabel("Overwrite").check();
  await conflicts.getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("Imported 1 report.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Q4 2025", exact: true })).toHaveCount(1);

  await page.getByRole("button", { name: "Edit: Q4 2025" }).click();
  await expect(page.getByLabel("Report Title")).toHaveValue("Original");
});

test("shows the app version from package.json", async ({ page }) => {
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  await page.goto("./");
  await expect(page.getByText(`Version ${version}`, { exact: false })).toBeVisible();
});

test("the report card menu works with the keyboard", async ({ page }) => {
  await createReport(page, "Q2", "2027");
  await page.getByRole("button", { name: "Back to dashboard" }).click();
  const more = page.getByRole("button", { name: "More actions: Q2 2027" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Duplicate" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitem", { name: "Delete" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(more).toBeFocused();
});

test("duplicating a report into a later quarter keeps its KPI values as history", async ({ page }) => {
  await createReport(page, "Q1", "2027");
  await page.getByRole("button", { name: "KPIs" }).click();
  await page.getByRole("button", { name: "Add KPI" }).click();
  await page.getByLabel("KPI name").fill("Patch rate");
  await page.getByLabel("Current Value").fill("42");
  await page.getByRole("button", { name: "Back to dashboard" }).click();

  await page.getByRole("button", { name: "More actions: Q1 2027" }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Quarter").selectOption("Q2");
  await dialog.getByLabel("Year").fill("2027");
  await dialog.getByRole("button", { name: "Duplicate" }).click();

  await page.getByRole("button", { name: "Edit: Q2 2027" }).click();
  await page.getByRole("button", { name: "KPIs" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Q1-2027: 42" })).toBeVisible();
});

test("demo data: top risks continue on a second slide, and slides stay light in the dark look", async ({ page }) => {
  const errors = watchForErrors(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");
  await page.getByRole("button", { name: "Load demo data" }).click();
  await expect(page.getByRole("article")).toHaveCount(4);

  // The app is dark ...
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe("rgb(11, 18, 32)");

  // ... the newest report's deck is not.
  await page.getByRole("button", { name: /^View: / }).first().click();
  await page.getByRole("button", { name: "Go to slide 3", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Top Risks/ })).toContainText("1/2");
  await expect(page.getByText("Ransomware on production systems")).toBeVisible();
  const slideBackground = await page.locator(".slide-surface > *").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(slideBackground).toBe("rgb(255, 255, 255)");

  await page.getByRole("button", { name: "Go to slide 4", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Top Risks/ })).toContainText("2/2");
  await expect(page.getByText("Cloud misconfiguration")).toBeVisible();

  // The setting overrides the device.
  await page.goto("./#/profile");
  await page.getByLabel("Appearance").selectOption("light");
  expect(await background()).toBe("rgb(248, 250, 252)");
  await page.reload();
  expect(await background()).toBe("rgb(248, 250, 252)");

  expect(errors).toEqual([]);
});
