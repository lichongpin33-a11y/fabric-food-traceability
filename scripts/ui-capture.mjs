import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const chromePath =
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const debugPort = 9333;
const baseUrl = "http://localhost:3000";
const traceToken = "eTAB2eEmsh_C0Rgpt51FI5PwcF73G-YK";
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const artifactsDirectory = path.join(projectRoot, "artifacts", "ui");
const profileDirectory = await mkdtemp(path.join(os.tmpdir(), "foodtrace-ui-"));
const errors = [];
const observations = {};

await mkdir(artifactsDirectory, { recursive: true });

const browser = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDirectory}`,
    "--window-size=1440,1000",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "about:blank",
  ],
  {
    stdio: "ignore",
    windowsHide: true,
  },
);

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (response.ok) return;
    } catch {
      // Chrome has not opened its debugging port yet.
    }
    await delay(200);
  }
  throw new Error("Chrome remote debugging port did not become available");
}

async function createPage(url) {
  const response = await fetch(
    `http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`,
    { method: "PUT" },
  );
  if (!response.ok) {
    throw new Error(`Unable to create Chrome target: ${response.status}`);
  }
  return response.json();
}

class DevToolsSession {
  constructor(webSocketUrl) {
    this.socket = new WebSocket(webSocketUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener("error", reject, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      for (const listener of this.listeners.get(message.method) || []) {
        listener(message.params);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(eventName, listener) {
    const listeners = this.listeners.get(eventName) || [];
    listeners.push(listener);
    this.listeners.set(eventName, listeners);
  }

  close() {
    this.socket.close();
  }
}

async function evaluate(session, expression) {
  const response = await session.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.text || "Browser evaluation failed");
  }
  return response.result?.value;
}

async function navigate(session, url) {
  await session.send("Page.navigate", { url });
  await delay(1800);
  await evaluate(
    session,
    `new Promise((resolve) => {
      if (document.readyState === "complete") resolve(true);
      else window.addEventListener("load", () => resolve(true), { once: true });
    })`,
  );
  await delay(500);
}

async function screenshot(session, name) {
  const response = await session.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false,
  });
  const target = path.join(artifactsDirectory, `${name}.png`);
  await writeFile(target, Buffer.from(response.data, "base64"));
  return target;
}

async function inspect(session, label) {
  const details = await evaluate(
    session,
    `({
      title: document.title,
      path: location.pathname,
      text: document.body.innerText.slice(0, 5000),
      buttons: [...document.querySelectorAll("button")].map((button) => button.innerText.trim()).filter(Boolean),
      dialogs: document.querySelectorAll("dialog[open]").length
    })`,
  );
  observations[label] = details;
}

try {
  await waitForDebugger();
  const page = await createPage(`${baseUrl}/login`);
  const session = new DevToolsSession(page.webSocketDebuggerUrl);
  await session.connect();

  session.on("Runtime.exceptionThrown", (event) => {
    errors.push(event.exceptionDetails?.text || "Runtime exception");
  });
  session.on("Log.entryAdded", (event) => {
    if (event.entry?.level === "error") {
      errors.push(event.entry.text);
    }
  });

  await Promise.all([
    session.send("Page.enable"),
    session.send("Runtime.enable"),
    session.send("Log.enable"),
    session.send("Network.enable"),
  ]);
  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await navigate(session, `${baseUrl}/login`);
  await inspect(session, "login");
  await screenshot(session, "01-login");

  const loginResult = await evaluate(
    session,
    `(async () => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "supplier", password: "FoodTrace@2026" })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message || "Login failed");
      localStorage.setItem("foodtrace.accessToken", payload.data.token);
      return payload.data.account;
    })()`,
  );
  observations.account = loginResult;

  await navigate(session, `${baseUrl}/`);
  await inspect(session, "dashboard");
  await screenshot(session, "02-dashboard");

  await evaluate(
    session,
    `document.querySelector('[data-page="products"]').click()`,
  );
  await delay(500);
  await evaluate(
    session,
    `document.querySelector('[data-action="show-qr"]').click()`,
  );
  await delay(900);
  await inspect(session, "qrModal");
  await screenshot(session, "03-qr-modal");

  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await navigate(session, `${baseUrl}/`);
  await inspect(session, "mobileDashboard");
  await screenshot(session, "04-mobile-dashboard");

  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate(session, `${baseUrl}/trace/${encodeURIComponent(traceToken)}`);
  await inspect(session, "trace");
  await screenshot(session, "05-consumer-trace");

  await evaluate(session, "localStorage.clear()");
  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await navigate(session, `${baseUrl}/verify`);
  await inspect(session, "mobileVerify");
  await screenshot(session, "06-mobile-verify");

  const required = {
    login: observations.login?.text?.includes("进入企业工作台"),
    dashboard: observations.dashboard?.text?.includes("经营概览"),
    qrModal: observations.qrModal?.dialogs > 0,
    trace: observations.trace?.text?.includes("从源头到餐桌"),
    mobileDashboard: observations.mobileDashboard?.text?.includes("经营概览"),
    mobileVerify: observations.mobileVerify?.text?.includes("验证一份食材"),
  };
  const failedChecks = Object.entries(required)
    .filter(([, passed]) => !passed)
    .map(([name]) => name);

  await writeFile(
    path.join(artifactsDirectory, "ui-check.json"),
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        required,
        failedChecks,
        errors,
        observations,
      },
      null,
      2,
    ),
  );

  session.close();
  if (failedChecks.length > 0 || errors.length > 0) {
    console.error(
      JSON.stringify({ status: "failed", required, failedChecks, errors }, null, 2),
    );
    process.exitCode = 1;
  } else {
    console.log(
      JSON.stringify(
        {
          status: "passed",
          required,
          screenshots: [
            "01-login.png",
            "02-dashboard.png",
            "03-qr-modal.png",
            "04-mobile-dashboard.png",
            "05-consumer-trace.png",
            "06-mobile-verify.png",
          ],
        },
        null,
        2,
      ),
    );
  }
} finally {
  browser.kill();
  await delay(300);
  await rm(profileDirectory, { recursive: true, force: true });
}
