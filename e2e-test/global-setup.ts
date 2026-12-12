import { FullConfig } from '@playwright/test';

const TRY_TIMEOUT_MS = 5_000;
const PAUSE_MS = 2_000;
const BUDGET_MS = 180_000;

// Waits until the frontend answers with the app's page before the first test runs.
//xxx: an open port is not enough: right after a start the port takes the connection and holds it with no
//     answer, so each try has its own short timeout and is sent again.
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = String(config.projects[0].use.baseURL);
  const started = Date.now();
  let ready = false;
  let lastProblem = 'no try made';
  let tries = 0;

  while (!ready && Date.now() - started < BUDGET_MS) {
    tries++;
    try {
      const response = await fetch(baseURL, { signal: AbortSignal.timeout(TRY_TIMEOUT_MS) });
      const body = await response.text();
      if (response.status === 200 && body.includes('<app-root')) {
        ready = true;
      } else {
        lastProblem = `status ${response.status}, app page not in the answer`;
      }
    } catch (error) {
      lastProblem = String(error);
    }
    if (!ready) {
      await new Promise(resolve => setTimeout(resolve, PAUSE_MS));
    }
  }

  if (!ready) {
    throw new Error(`${baseURL} gave no app page in ${BUDGET_MS / 1000} s (${tries} tries); last: ${lastProblem}`);
  }
  console.log(`${baseURL} ready on try ${tries} (${Date.now() - started} ms)`);
}
