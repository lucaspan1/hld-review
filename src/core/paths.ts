import path from "node:path";
import { RuntimeConfig } from "../types";

export function resolveConfig(cwd: string): RuntimeConfig {
  const dataDir = path.join(cwd, "data");
  const remoteDebuggingPort = Number(process.env.HLD_REMOTE_DEBUG_PORT ?? "9222");
  return {
    authDir: path.join(cwd, ".auth", "browser"),
    chromeProfileDir: path.join(cwd, ".auth", "chrome-profile"),
    remoteDebuggingPort,
    remoteDebuggingUrl: `http://127.0.0.1:${remoteDebuggingPort}`,
    dataDir,
    taskDir: path.join(dataDir, "tasks"),
    manifestPath: path.join(dataDir, "manifest.json"),
    rulesDir: path.join(cwd, "rules"),
    outputDir: dataDir,
    dingtalkTableUrl:
      process.env.HLD_TABLE_URL ??
      "https://alidocs.dingtalk.com/i/nodes/kDnRL6jAJM3A2YvOuL9l4ZmDWyMoPYe1?iframeQuery=entrance%3Ddata%26sheetId%3Dc5487m4%26viewId%3DIZMHKmG",
    devTaskBaseUrl:
      process.env.HLD_DEV_TASK_BASE_URL ??
      "https://dev.iwhalecloud.com/portal/zcm-devspace/spa/task/pc"
  };
}
