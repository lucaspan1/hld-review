import { Frame, Page } from "playwright";
import { TableEntry } from "../types";

const COLUMN_ALIASES: Record<string, string[]> = {
  registerDate: ["日期", "登记日期", "方案日期"],
  reviewStatus: ["方案评审状态", "评审状态"],
  ticketId: ["单号", "任务单号", "需求单号"],
  title: ["需求简述", "标题", "需求名称"],
  sa: ["SA", "方案SA", "架构师"],
  hldLink: ["HLD文档链接", "HLD链接", "方案链接"]
};

const TABLE_READY_SELECTORS = [
  ".header-container",
  ".header-cell",
  "[role='grid']",
  "[role='row']"
];

const LOGIN_HINT_PATTERNS = ["登录", "扫码登录", "手机号登录", "验证码", "钉钉登录"];
const URL_REGEX = /https?:\/\/[^\s<>"')\]]+/i;

interface GridHeaderCell {
  text: string;
  colIndex: number;
}

interface GridCellRecord {
  rowId: string;
  colIndex: number;
  text: string;
  hrefs: string[];
}

interface TableMetadata {
  headers: GridHeaderCell[];
}

function normalizeHeaderName(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\n/g, " ").trim();
}

function mapHeaders(headers: GridHeaderCell[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    const matched = headers.find((header) =>
      aliases.some((alias) => header.text.includes(alias))
    );
    if (matched) {
      result[field] = matched.colIndex;
    }
  }
  return result;
}

function extractFirstUrl(value: string): string | undefined {
  return value.match(URL_REGEX)?.[0];
}

async function detectLoginPage(page: Page): Promise<boolean> {
  const title = await page.title().catch(() => "");
  if (LOGIN_HINT_PATTERNS.some((pattern) => title.includes(pattern))) {
    return true;
  }

  const bodyText = await page.locator("body").innerText().catch(() => "");
  return LOGIN_HINT_PATTERNS.some((pattern) => bodyText.includes(pattern));
}

async function resolveDataFrame(page: Page): Promise<Frame> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const frame =
      page.frames().find((candidate) => candidate.url().includes("/iframe/notable")) ?? null;
    if (frame) {
      return frame;
    }
    await page.waitForTimeout(1000);
  }

  if (await detectLoginPage(page)) {
    throw new Error("DingTalk 登录可能已失效，请重新执行 `npm.cmd run auth`。");
  }

  throw new Error("未找到 DingTalk 数据 iframe。");
}

async function waitForTableReady(frame: Frame, page: Page): Promise<void> {
  for (const selector of TABLE_READY_SELECTORS) {
    try {
      await frame.locator(selector).first().waitFor({ state: "visible", timeout: 5000 });
      return;
    } catch {
      // try next selector
    }
  }

  if (await detectLoginPage(page)) {
    throw new Error("DingTalk 登录可能已失效，请重新执行 `npm.cmd run auth`。");
  }

  throw new Error("DingTalk 表格未就绪，页面可能仍在加载或结构已变化。");
}

async function resetGridToTop(frame: Frame): Promise<void> {
  await frame
    .evaluate(() => {
      const candidates = [
        ".grid-view",
        ".GridViewAdapter",
        "[data-testid='grid-view']",
        "[role='grid']"
      ];

      for (const selector of candidates) {
        const element = document.querySelector(selector) as HTMLElement | null;
        if (!element) {
          continue;
        }
        element.scrollTop = 0;
        const scroller = element.closest("[style*='overflow']") as HTMLElement | null;
        if (scroller) {
          scroller.scrollTop = 0;
        }
      }
    })
    .catch(() => {});

  await frame.waitForTimeout(600);
}

function parseFrameParams(frame: Frame): {
  docKey: string;
  dentryKey: string;
  sheetId: string;
  viewId: string;
} {
  const frameUrl = new URL(frame.url());
  const docKey = frameUrl.searchParams.get("docKey") ?? "";
  const dentryKey = frameUrl.searchParams.get("dentryKey") ?? "";
  const sheetId = frameUrl.searchParams.get("sheetId") ?? "";
  const viewId = frameUrl.searchParams.get("viewId") ?? "";

  if (!docKey || !dentryKey || !sheetId || !viewId) {
    throw new Error(`未能从 DingTalk iframe URL 中解析表格参数: ${frame.url()}`);
  }

  return { docKey, dentryKey, sheetId, viewId };
}

async function clearStoredScrollState(page: Page, frame: Frame): Promise<Frame> {
  const { viewId } = parseFrameParams(frame);
  await frame.evaluate((runtimeViewId) => {
    sessionStorage.removeItem(`scroll_state_${runtimeViewId}`);
  }, viewId);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });

  const refreshedFrame = await resolveDataFrame(page);
  await waitForTableReady(refreshedFrame, page);
  return refreshedFrame;
}

async function fetchTableMetadata(page: Page, frame: Frame): Promise<TableMetadata> {
  const { docKey, dentryKey, sheetId, viewId } = parseFrameParams(frame);
  const payload = await page.evaluate(
    async ({ docKey: runtimeDocKey, dentryKey: runtimeDentryKey }) => {
      const response = await fetch("/api/document/data", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "a-doc-key": runtimeDocKey,
          "a-dentry-key": runtimeDentryKey
        },
        body: JSON.stringify({ pageMode: 2 })
      });
      return response.json();
    },
    { docKey, dentryKey }
  );

  const content = payload?.data?.documentContent?.checkpoint?.content;
  if (!content) {
    throw new Error("从 DingTalk 接口读取表格元数据失败，document content 为空。");
  }

  const notable = JSON.parse(content);
  const sheet = notable?.sheetMap?.[sheetId];
  const view = sheet?.viewMap?.[viewId];
  const fieldMap = sheet?.fieldMap ?? {};

  if (!sheet || !view) {
    throw new Error(`未能在 DingTalk 元数据中找到 sheet=${sheetId} 或 view=${viewId}。`);
  }

  const hiddenFields = view?.custom?.hiddenFields ?? {};
  const visibleColumns = (view.columns ?? []).filter(
    (fieldId: string) => hiddenFields[fieldId] !== true
  );

  const headers = visibleColumns.map((fieldId: string, index: number) => {
    const field = fieldMap[fieldId];
    return {
      text: normalizeHeaderName(field?.name ?? fieldId),
      colIndex: index + 1
    };
  });

  return { headers };
}

async function extractHeaders(frame: Frame): Promise<GridHeaderCell[]> {
  const fromHeaderCells = await frame.locator(".header-cell").evaluateAll((nodes) =>
    nodes
      .map((node) => {
        const element = node as HTMLElement;
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
        const colIndexText =
          element.getAttribute("aria-colindex") ??
          element.closest<HTMLElement>("[aria-colindex]")?.getAttribute("aria-colindex") ??
          "";
        const colIndex = Number.parseInt(colIndexText, 10);
        return { text, colIndex };
      })
      .filter((item) => item.text && Number.isFinite(item.colIndex))
  );
  if (fromHeaderCells.length > 0) {
    return fromHeaderCells;
  }

  const fromColumnHeaders = await frame.locator("[role='columnheader']").evaluateAll((nodes) =>
    nodes
      .map((node) => {
        const element = node as HTMLElement;
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
        const colIndex = Number.parseInt(element.getAttribute("aria-colindex") ?? "", 10);
        return { text, colIndex };
      })
      .filter((item) => item.text && Number.isFinite(item.colIndex))
  );
  if (fromColumnHeaders.length > 0) {
    return fromColumnHeaders;
  }

  return [];
}

async function extractGridCells(frame: Frame): Promise<GridCellRecord[]> {
  return frame.locator("[role='gridcell'][data-row-id][aria-colindex]").evaluateAll((nodes) =>
    nodes
      .map((node) => {
        const element = node as HTMLElement;
        const rowId = element.getAttribute("data-row-id") ?? "";
        const colIndex = Number.parseInt(element.getAttribute("aria-colindex") ?? "", 10);
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
        const hrefs = Array.from(element.querySelectorAll("a"))
          .map((anchor) => (anchor as HTMLAnchorElement).href)
          .filter(Boolean);

        return { rowId, colIndex, text, hrefs };
      })
      .filter((item) => item.rowId && Number.isFinite(item.colIndex))
  );
}

function mergeEntries(...groups: TableEntry[][]): TableEntry[] {
  const merged = new Map<string, TableEntry>();
  for (const group of groups) {
    for (const entry of group) {
      const existing = merged.get(entry.ticketId);
      if (!existing) {
        merged.set(entry.ticketId, { ...entry });
        continue;
      }

      merged.set(entry.ticketId, {
        ticketId: entry.ticketId,
        title: existing.title || entry.title,
        sa: existing.sa || entry.sa,
        reviewStatus: existing.reviewStatus || entry.reviewStatus,
        registerDate: existing.registerDate || entry.registerDate,
        hldLink: existing.hldLink || entry.hldLink
      });
    }
  }

  return Array.from(merged.values()).sort((left, right) =>
    right.registerDate.localeCompare(left.registerDate)
  );
}

async function waitForRenderedColumnData(
  frame: Frame,
  colIndices: number[],
  matcher: RegExp,
  timeoutMs = 15000
): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const hasData = await frame
      .locator("[role='gridcell'][data-row-id][aria-colindex]")
      .evaluateAll(
        (nodes, runtime) =>
          nodes.some((node) => {
            const colIndex = Number.parseInt(node.getAttribute("aria-colindex") ?? "", 10);
            if (!runtime.colIndices.includes(colIndex)) {
              return false;
            }
            const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
            return new RegExp(runtime.matcher).test(text);
          }),
        { colIndices, matcher: matcher.source }
      )
      .catch(() => false);

    if (hasData) {
      return;
    }
    await frame.waitForTimeout(1000);
  }
}

async function shiftGridHorizontally(
  page: Page,
  frame: Frame,
  delta: number
): Promise<boolean> {
  const indicator = frame.locator(".zscroller-indicator-x.indicator-x").first();
  const box = await indicator.boundingBox().catch(() => null);
  if (!box) {
    return false;
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + delta, box.y + box.height / 2, {
    steps: 15
  });
  await page.mouse.up();
  await frame.waitForTimeout(1200);
  return true;
}

async function collectStatusCellsFromSameSession(
  page: Page,
  frame: Frame
): Promise<{ cells: GridCellRecord[]; headers: GridHeaderCell[] } | null> {
  const deltas = [490, 470, 430];

  for (const delta of deltas) {
    const shifted = await shiftGridHorizontally(page, frame, delta);
    if (!shifted) {
      continue;
    }

    await frame.waitForTimeout(5000);
    const headers = await extractHeaders(frame);
    const headerMap = mapHeaders(headers);
    if (headerMap.reviewStatus !== undefined) {
      await waitForRenderedColumnData(frame, [headerMap.reviewStatus], /已评审|未评审|疑问/);
      return { cells: await extractGridCells(frame), headers };
    }
  }

  return null;
}

function buildEntriesFromGrid(
  cells: GridCellRecord[],
  headerMap: Record<string, number>
): TableEntry[] {
  const rows = new Map<
    string,
    {
      texts: Map<number, string>;
      hrefs: string[];
    }
  >();

  for (const cell of cells) {
    let row = rows.get(cell.rowId);
    if (!row) {
      row = { texts: new Map<number, string>(), hrefs: [] };
      rows.set(cell.rowId, row);
    }

    if (cell.text) {
      row.texts.set(cell.colIndex, cell.text);
    }
    if (cell.hrefs.length > 0) {
      row.hrefs.push(...cell.hrefs);
    }
  }

  const entries: TableEntry[] = [];
  for (const row of rows.values()) {
    const ticketId = row.texts.get(headerMap.ticketId) ?? "";
    if (!ticketId || !/\d{6,}/.test(ticketId)) {
      continue;
    }

    const hldText =
      headerMap.hldLink !== undefined ? row.texts.get(headerMap.hldLink) ?? "" : "";
    const hldLink =
      row.hrefs.find((href) => /alidocs|docs\.iwhalecloud|iwhalecloud/.test(href)) ??
      extractFirstUrl(hldText);

    entries.push({
      ticketId,
      title: row.texts.get(headerMap.title) ?? "",
      sa: headerMap.sa !== undefined ? row.texts.get(headerMap.sa) ?? "" : "",
      reviewStatus:
        headerMap.reviewStatus !== undefined ? row.texts.get(headerMap.reviewStatus) ?? "" : "",
      registerDate: row.texts.get(headerMap.registerDate) ?? "",
      hldLink
    });
  }

  return entries.sort((left, right) => right.registerDate.localeCompare(left.registerDate));
}

export function parseFlexibleDate(value: string, now = new Date()): Date | null {
  const text = value.trim();
  if (!text) {
    return null;
  }

  const normalized = text.replace(/[./]/g, "-");
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(normalized)) {
    const direct = new Date(normalized);
    if (!Number.isNaN(direct.getTime())) {
      return direct;
    }
  }

  const shortMatch = normalized.match(/^(\d{1,2})-(\d{1,2})$/);
  if (shortMatch) {
    const [, month, day] = shortMatch;
    const year = now.getFullYear();
    const candidate = new Date(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`);
    return Number.isNaN(candidate.getTime()) ? null : candidate;
  }

  return null;
}

export function filterEntries(
  entries: TableEntry[],
  days: number,
  status = "未评审",
  now = new Date()
): TableEntry[] {
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - days);

  return entries.filter((entry) => {
    if (!entry.ticketId || !entry.reviewStatus) {
      return false;
    }
    if (!entry.reviewStatus.includes(status)) {
      return false;
    }
    const date = parseFlexibleDate(entry.registerDate, now);
    if (!date) {
      return false;
    }
    return date >= cutoff;
  });
}

export async function collectTableEntries(page: Page): Promise<TableEntry[]> {
  await page.setViewportSize({ width: 2200, height: 1400 }).catch(() => {});
  await page.waitForLoadState("domcontentloaded", { timeout: 60000 });

  let frame = await resolveDataFrame(page);
  await waitForTableReady(frame, page);
  frame = await clearStoredScrollState(page, frame);

  let headers = await extractHeaders(frame);
  if (headers.length === 0) {
    try {
      headers = (await fetchTableMetadata(page, frame)).headers;
    } catch {
      headers = [];
    }
  }

  const headerMap = mapHeaders(headers);
  if (headerMap.ticketId === undefined || headerMap.registerDate === undefined) {
    throw new Error(
      `Failed to identify required columns in the DingTalk table. Visible headers: ${headers
        .map((header) => header.text)
        .join(", ")}`
    );
  }

  await frame.waitForTimeout(10000);
  await waitForRenderedColumnData(frame, [headerMap.ticketId, headerMap.title ?? 3], /\d{6,}|./);
  const leftCells = await extractGridCells(frame);
  const leftEntries = buildEntriesFromGrid(leftCells, headerMap);

  const statusSnapshot = await collectStatusCellsFromSameSession(page, frame);
  if (!statusSnapshot) {
    return leftEntries;
  }

  const statusEntries = buildEntriesFromGrid(
    statusSnapshot.cells,
    mapHeaders(statusSnapshot.headers)
  );
  return mergeEntries(leftEntries, statusEntries);
}
