import { Locator, Page } from "playwright";
import { readRichDocument } from "./doc-reader";
import { htmlToMarkdown } from "../core/markdown";

const LINK_REGEX = /(https?:\/\/[^\s)>\]]+)/g;
const DIRECT_URL_REGEX = /^https?:\/\//i;

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function normalizePreferredHldLink(link: string | undefined): string | null {
  if (!link) {
    return null;
  }

  const trimmed = link.trim();
  if (!trimmed || !DIRECT_URL_REGEX.test(trimmed)) {
    return null;
  }

  return trimmed;
}

async function waitForTaskPage(page: Page): Promise<void> {
  await page.waitForLoadState("domcontentloaded");
  await page.locator("#component-basic-info").waitFor({ state: "visible", timeout: 15000 });
}

async function extractRequirementSection(
  page: Page
): Promise<{ markdown: string; selector: string } | null> {
  const heading = page.locator("#component-markdown-info");
  if ((await heading.count()) === 0) {
    return null;
  }

  const section = heading.locator("xpath=following-sibling::*[1]");
  if ((await section.count()) === 0) {
    return null;
  }

  const html = await section.evaluate((element) => (element as HTMLElement).innerHTML);
  if (!html.trim()) {
    return null;
  }

  return {
    markdown: htmlToMarkdown(html),
    selector: "#component-markdown-info + *"
  };
}

async function findDescriptionsContentCell(section: Locator): Promise<Locator | null> {
  const labels = section.locator("td.ant-descriptions-item-label");
  const count = await labels.count();

  for (let index = 0; index < count; index += 1) {
    const labelText = normalizeText(await labels.nth(index).innerText());
    if (labelText !== "内容") {
      continue;
    }

    const row = labels.nth(index).locator("xpath=ancestor::tr[1]");
    const rowCells = row.locator("td");
    const rowCount = await rowCells.count();
    for (let cellIndex = 0; cellIndex < rowCount - 1; cellIndex += 1) {
      const currentText = normalizeText(await rowCells.nth(cellIndex).innerText());
      if (currentText !== "内容") {
        continue;
      }
      return rowCells.nth(cellIndex + 1);
    }
  }

  return null;
}

async function extractHldSection(
  page: Page
): Promise<{ markdown: string; selector: string } | null> {
  const heading = page.locator("#component-hld-and-lld-info");
  if ((await heading.count()) === 0) {
    return null;
  }

  const section = heading.locator("xpath=following-sibling::nz-descriptions[1]");
  if ((await section.count()) === 0) {
    return null;
  }

  const contentCell = await findDescriptionsContentCell(section);
  if (!contentCell) {
    return null;
  }

  const html = await contentCell.evaluate((element) => (element as HTMLElement).innerHTML);
  if (!html.trim()) {
    return null;
  }

  return {
    markdown: htmlToMarkdown(html),
    selector: "#component-hld-and-lld-info + nz-descriptions"
  };
}

function extractLinks(markdown: string): string[] {
  return Array.from(markdown.matchAll(LINK_REGEX)).map((match) => match[1]);
}

export async function collectTaskArtifacts(
  page: Page,
  taskUrl: string,
  preferredHldLink?: string
): Promise<{
  requirement: { markdown: string; selector: string };
  hld: { markdown: string; selector: string; url: string; strategy: string };
}> {
  await page.goto(taskUrl, { waitUntil: "domcontentloaded" });
  await waitForTaskPage(page);

  const requirement = await extractRequirementSection(page);
  if (!requirement) {
    throw new Error("Failed to find requirement section in task detail page.");
  }

  const preferredLink = normalizePreferredHldLink(preferredHldLink);
  if (preferredLink) {
    try {
      const linkedDoc = await readRichDocument(page, preferredLink);
      return {
        requirement,
        hld: {
          markdown: linkedDoc.markdown,
          selector: linkedDoc.selector,
          url: preferredLink,
          strategy: "table-linked-document"
        }
      };
    } catch {
      await page.goto(taskUrl, { waitUntil: "domcontentloaded" });
      await waitForTaskPage(page);
    }
  }

  const hld = await extractHldSection(page);
  if (!hld) {
    throw new Error("Failed to find HLD section in task detail page, and no usable table HLD link was collected.");
  }

  const links = extractLinks(hld.markdown);
  if (links.length > 0) {
    const linkedDoc = await readRichDocument(page, links[0]);
    return {
      requirement,
      hld: {
        markdown: linkedDoc.markdown,
        selector: linkedDoc.selector,
        url: links[0],
        strategy: "linked-document"
      }
    };
  }

  return {
    requirement,
    hld: {
      markdown: hld.markdown,
      selector: hld.selector,
      url: taskUrl,
      strategy: "task-detail"
    }
  };
}
