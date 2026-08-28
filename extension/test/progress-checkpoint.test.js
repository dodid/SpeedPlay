const assert = require("node:assert/strict");
const test = require("node:test");
const {
  reportIntervalMs,
  supportsProgressCheckpoints
} = require("../progress-checkpoint.js");

test("progress reporting is limited to supported MOOC hosts", () => {
  assert.equal(supportsProgressCheckpoints("courses.zju.edu.cn"), true);
  assert.equal(supportsProgressCheckpoints("course.zju.edu.cn"), true);
  assert.equal(supportsProgressCheckpoints("example.com"), false);
});

test("normal speeds use the site's own progress schedule", () => {
  assert.equal(reportIntervalMs(1), null);
  assert.equal(reportIntervalMs(2), null);
});

test("high-speed intervals target 80 media seconds per report", () => {
  assert.equal(reportIntervalMs(4), 20000);
  assert.equal(reportIntervalMs(16), 5000);
  assert.equal(reportIntervalMs(32), 2500);
});

test("invalid rates do not schedule reports", () => {
  assert.equal(reportIntervalMs(0), null);
  assert.equal(reportIntervalMs(Number.NaN), null);
});
