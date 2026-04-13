import { chromium, Browser, BrowserContext, Page } from "playwright";
import { ensureDir } from "./fs";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveChromeExecutable(): Promise<string> {
  const localAppData = process.env.LOCALAPPDATA ?? "";
  const programFiles = process.env["ProgramFiles"] ?? "C:\\Program Files";
  const programFilesX86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";

  const candidates = [
    path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(localAppData, "Microsoft", "Edge", "Application", "msedge.exe")
  ];

  for (const candidate of candidates) {
    if (candidate && (await pathExists(candidate))) {
      return candidate;
    }
  }

  throw new Error("Could not find Chrome or Edge. Please install Chrome or set up a supported browser.");
}

export async function launchManagedChrome(
  chromeProfileDir: string,
  remoteDebuggingPort: number,
  urls: string[]
): Promise<string> {
  await ensureDir(chromeProfileDir);
  const executable = await resolveChromeExecutable();
  const args = [
    `--remote-debugging-port=${remoteDebuggingPort}`,
    `--user-data-dir=${chromeProfileDir}`,
    "--new-window",
    ...urls
  ];

  const child = spawn(executable, args, {
    detached: true,
    stdio: "ignore"
  });
  child.unref();
  return executable;
}

export async function isRemoteBrowserReady(remoteDebuggingUrl: string): Promise<boolean> {
  try {
    const response = await fetch(`${remoteDebuggingUrl}/json/version`);
    return response.ok;
  } catch {
    return false;
  }
}

async function connectRemoteBrowser(remoteDebuggingUrl: string): Promise<Browser> {
  return chromium.connectOverCDP(remoteDebuggingUrl);
}

export async function getOrCreatePage(context: BrowserContext): Promise<Page> {
  return context.pages()[0] ?? context.newPage();
}

export async function withManagedBrowser<T>(
  remoteDebuggingUrl: string,
  fn: (context: BrowserContext, browser: Browser) => Promise<T>
): Promise<T> {
  const browser = await connectRemoteBrowser(remoteDebuggingUrl);
  try {
    const context = browser.contexts()[0];
    if (!context) {
      throw new Error("Connected browser has no reusable context. Re-run `npm.cmd run auth` and keep that browser open.");
    }
    return await fn(context, browser);
  } finally {
    await browser.close();
  }
}
