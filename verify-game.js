const { chromium } = require("playwright");

const baseUrl = "http://127.0.0.1:4173";
const BOT_DELAY_MS = 420;

async function readState(page) {
  return page.evaluate(() => JSON.parse(window.render_game_to_text()));
}

async function runHomeScenario(page) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  const title = await page.locator(".home-title").textContent();
  const modeCount = await page.locator(".mode-button").count();
  await page.screenshot({ path: "artifacts/home-screen.png", fullPage: true });
  return { title, modeCount };
}

async function runNormalExpansionScenario(page) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Normal" }).click();
  await page.evaluate(() => {
    window.__gameTest.setState({
      screen: "game",
      mode: "normal",
      board: [
        ["X", "O", "X"],
        ["X", "O", "O"],
        ["O", "X", ""],
      ],
      currentPlayer: "X",
      winner: null,
      isBotThinking: false,
      score: 0,
      pendingExpansionChoice: false,
    });
  });
  await page.getByLabel("Row 3 column 3").click();

  const state = await readState(page);
  const pickerVisible = await page.locator("#expansion-picker").isVisible();
  await page.getByRole("button", { name: "Top" }).click();
  await page.waitForTimeout(BOT_DELAY_MS + 160);
  const postChoiceState = await readState(page);
  await page.screenshot({ path: "artifacts/normal-screen.png", fullPage: true });
  return { state, pickerVisible, postChoiceState };
}

async function runHardExpansionScenario(page) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Hard" }).click();
  await page.evaluate(() => {
    window.__gameTest.setState({
      screen: "game",
      mode: "hard",
      board: [
        ["X", "O", "X"],
        ["X", "O", "O"],
        ["O", "X", ""],
      ],
      currentPlayer: "X",
      winner: null,
      isBotThinking: false,
      score: 0,
      pendingExpansionChoice: false,
    });
  });
  await page.getByLabel("Row 3 column 3").click();
  const state = await readState(page);
  const pickerVisible = await page.locator("#expansion-picker").isVisible();
  await page.screenshot({ path: "artifacts/hard-screen.png", fullPage: true });
  return { state, pickerVisible };
}

async function runLeaveScenario(page) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Two-Player" }).click();
  await page.getByRole("button", { name: "Return to home" }).click();

  const state = await readState(page);
  const homeVisible = await page.locator(".home-title").isVisible();
  await page.screenshot({ path: "artifacts/leave-screen.png", fullPage: true });
  return { state, homeVisible };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  const consoleErrors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  const home = await runHomeScenario(page);
  const normal = await runNormalExpansionScenario(page);
  const hard = await runHardExpansionScenario(page);
  const leave = await runLeaveScenario(page);

  await browser.close();

  console.log(
    JSON.stringify(
      {
        home,
        normal,
        hard,
        leave,
        consoleErrors,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
