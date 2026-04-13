import fs from "node:fs/promises";
import path from "node:path";
import { Frame, Page } from "playwright";
import { htmlToMarkdown } from "../core/markdown";

const FALLBACK_CONTENT_SELECTORS = [
  "article",
  "[role='main']",
  ".doc-content",
  ".ql-editor",
  ".markdown-body",
  ".wiki-content",
  ".rich-text",
  "main"
];

const DINGTALK_IFRAME_NAME = "wiki-doc-iframe";
const ZERO_WIDTH_CHARS = /[\u200B-\u200F\uFEFF]/g;
const DINGTALK_UI_LINES = new Set([
  "/",
  "...",
  "分享",
  "编辑",
  "菜单",
  "插入",
  "AI 创作",
  "默认",
  "正文",
  "Text",
  "标题1",
  "标题2",
  "标题3",
  "标题4",
  "标题5",
  "标题6",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "引用",
  "默认字体",
  "图片",
  "表格",
  "文件",
  "链接",
  "查找替换",
  "文中提及",
  "评论",
  "添加图标",
  "添加封面",
  "AI生成封面",
  "我知道了",
  "立即体验",
  "设置文档信息",
  "点赞",
  "送能量",
  "全文",
  "字数统计",
  "大纲"
]);

function normalizeText(text: string): string {
  return text.replace(ZERO_WIDTH_CHARS, "").replace(/\r/g, "").trim();
}

function isLikelyDingTalkDoc(url: string): boolean {
  return /alidocs\.dingtalk\.com/i.test(url);
}

function isLikelyJunkMarkdown(markdown: string): boolean {
  const sample = markdown.slice(0, 1000);
  return sample.includes("window.__isSSG__") || sample.includes("webpack") || sample.includes("ssr_frontend_data");
}

function isUiNoiseLine(line: string): boolean {
  if (!line) {
    return true;
  }
  if (DINGTALK_UI_LINES.has(line)) {
    return true;
  }
  return (
    line.startsWith("上次编辑") ||
    line.startsWith("点赞表态") ||
    line.startsWith("发表你的评论") ||
    line.startsWith("字符数（不含空格）") ||
    line.startsWith("字符数（含空格）") ||
    line.startsWith("字数") ||
    line.startsWith("添加链接到") ||
    line.startsWith("下载到本地") ||
    line.startsWith("导出到") ||
    line.startsWith("权限管理") ||
    line.startsWith("关注文档更新") ||
    line.startsWith("复制链接") ||
    line.startsWith("保存为模板") ||
    line.startsWith("文档信息") ||
    line.startsWith("历史记录") ||
    line.startsWith("偏好设置")
  );
}

function looksLikeSectionHeading(line: string): boolean {
  return (
    /^#+\s*/.test(line) ||
    /^[一二三四五六七八九十]+、/.test(line) ||
    /^\d+(\.\d+)+\s*/.test(line) ||
    /^\d+、/.test(line) ||
    /^[（(]?[一二三四五六七八九十][）)]/.test(line) ||
    /^(需求|方案|配置修改|原始需求|业务流程以及方案描述|H5|接口|数据库|测试|风险|背景|目标|范围)[:：]$/.test(line)
  );
}

function sanitizeDingTalkText(rawText: string): string {
  const normalizedLines = rawText
    .split("\n")
    .map((line) => normalizeText(line))
    .filter(Boolean);

  if (normalizedLines.length === 0) {
    return "";
  }

  const title = normalizedLines[0];
  let candidateLines = normalizedLines.slice();
  candidateLines = candidateLines.filter((line) => !isUiNoiseLine(line));

  const titleIndex = candidateLines.findIndex((line) => line === title);
  if (titleIndex > 0) {
    candidateLines = candidateLines.slice(titleIndex);
  }

  const firstHeadingIndex = candidateLines.findIndex((line, index) => index > 0 && looksLikeSectionHeading(line));
  if (firstHeadingIndex > 0) {
    candidateLines = [candidateLines[0], ...candidateLines.slice(firstHeadingIndex)];
  }

  const endIndex = candidateLines.findIndex(
    (line, index) =>
      index > 0 &&
      (line === "点赞" ||
        line === "发表你的评论" ||
        line === "大纲" ||
        /^\d+\s*个字$/.test(line) ||
        line.startsWith("字符数（不含空格）") ||
        line.startsWith("字符数（含空格）") ||
        line.startsWith("字数"))
  );
  if (endIndex > 0) {
    candidateLines = candidateLines.slice(0, endIndex);
  }

  while (candidateLines.length > 0 && /^\d+$/.test(candidateLines[candidateLines.length - 1])) {
    candidateLines.pop();
  }

  while (
    candidateLines.length > 1 &&
    !looksLikeSectionHeading(candidateLines[candidateLines.length - 1]) &&
    candidateLines[candidateLines.length - 1].length <= 10
  ) {
    candidateLines.pop();
  }

  return candidateLines.join("\n").trim();
}

function plainTextToMarkdown(text: string): string {
  return text
    .split("\n")
    .map((line, index) => {
      if (index === 0) {
        return `# ${line}`;
      }
      return line;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractBySelector(page: Page | Frame, selector: string): Promise<string | null> {
  const locator = page.locator(selector).first();
  if ((await locator.count()) === 0) {
    return null;
  }

  const html = await locator.evaluate((element) => (element as HTMLElement).innerHTML);
  if (!html.trim()) {
    return null;
  }

  const markdown = htmlToMarkdown(html);
  return markdown.trim() ? markdown : null;
}

async function waitForDingTalkIframe(page: Page, timeoutMs = 20000): Promise<Frame | null> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const frame =
      page.frames().find(
        (candidate) =>
          candidate.name() === DINGTALK_IFRAME_NAME || candidate.url().includes("/note/edit?")
      ) ?? null;
    if (frame) {
      return frame;
    }
    await page.waitForTimeout(1000);
  }
  return null;
}

async function readDownloadedMarkdown(page: Page): Promise<{ markdown: string; selector: string } | null> {
  const frame = await waitForDingTalkIframe(page);
  if (!frame) {
    return null;
  }

  await frame.waitForTimeout(10000);
  await frame.getByTestId("doc-header-more-button").click({ force: true });
  await frame.waitForTimeout(1000);
  await frame.locator('[data-role="operationBar_export"]').click({ force: true });
  await frame.waitForTimeout(1000);

  const downloadPromise = page.waitForEvent("download", { timeout: 20000 });
  await frame.locator("text=Markdown(.md)").click({ force: true, timeout: 10000 });
  const download = await downloadPromise;

  const downloadDir = path.join(process.cwd(), "data", "tmp-doc-downloads");
  await fs.mkdir(downloadDir, { recursive: true });
  const targetPath = path.join(downloadDir, await download.suggestedFilename());
  await download.saveAs(targetPath);
  const markdown = await fs.readFile(targetPath, "utf8");
  await fs.unlink(targetPath).catch(() => {});

  return {
    markdown: markdown.trim(),
    selector: "iframe:wiki-doc-iframe download->Markdown(.md)"
  };
}

async function readDingTalkDocument(page: Page): Promise<{ markdown: string; selector: string } | null> {
  try {
    const downloaded = await readDownloadedMarkdown(page);
    if (downloaded) {
      return downloaded;
    }
  } catch {
    // fall back to iframe text extraction
  }

  const frame = await waitForDingTalkIframe(page);
  if (!frame) {
    return null;
  }

  await frame.waitForTimeout(10000);
  const rawText = await frame.locator("body").innerText().catch(() => "");
  const cleanedText = sanitizeDingTalkText(rawText);
  if (cleanedText) {
    return {
      markdown: plainTextToMarkdown(cleanedText),
      selector: "iframe:wiki-doc-iframe body::text"
    };
  }

  for (const selector of FALLBACK_CONTENT_SELECTORS) {
    const markdown = await extractBySelector(frame, selector);
    if (markdown && !isLikelyJunkMarkdown(markdown)) {
      return { markdown, selector: `iframe:wiki-doc-iframe ${selector}` };
    }
  }

  return null;
}

export async function readRichDocument(
  page: Page,
  url: string,
  selectors: string[] = FALLBACK_CONTENT_SELECTORS
): Promise<{ markdown: string; selector: string }> {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

  if (isLikelyDingTalkDoc(url)) {
    const dingTalkDocument = await readDingTalkDocument(page);
    if (dingTalkDocument) {
      return dingTalkDocument;
    }
  }

  await page.waitForTimeout(3000);
  for (const selector of selectors) {
    const markdown = await extractBySelector(page, selector);
    if (markdown && !isLikelyJunkMarkdown(markdown)) {
      return { markdown, selector };
    }
  }

  const body = await page.locator("body").innerHTML();
  const markdown = htmlToMarkdown(body);
  if (isLikelyJunkMarkdown(markdown)) {
    throw new Error(`Failed to extract clean document content from ${url}`);
  }

  return {
    markdown,
    selector: "body"
  };
}
