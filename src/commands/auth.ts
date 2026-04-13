import { RuntimeConfig } from "../types";
import { isRemoteBrowserReady, launchManagedChrome } from "../core/browser";

export async function authCommand(config: RuntimeConfig): Promise<void> {
  const isReady = await isRemoteBrowserReady(config.remoteDebuggingUrl);
  if (isReady) {
    console.log(`A managed browser is already available at ${config.remoteDebuggingUrl}.`);
    console.log("Use that browser window to complete or refresh DingTalk and iWhaleCloud login.");
    console.log("Keep the browser open while running fetch.");
    return;
  }

  const executable = await launchManagedChrome(config.chromeProfileDir, config.remoteDebuggingPort, [
    config.dingtalkTableUrl,
    config.devTaskBaseUrl
  ]);

  console.log(`Managed browser launched with: ${executable}`);
  console.log(`Remote debugging endpoint: ${config.remoteDebuggingUrl}`);
  console.log("Please log in to DingTalk in the first tab and iWhaleCloud in the second tab.");
  console.log("Keep this browser open while running fetch, list-review-targets, or any collection workflow.");
}
