import assert from "node:assert/strict";
import test from "node:test";
import { anchorIsVisible, anchorMessageIndex, scrollTopFor, stickModeAfterUserScroll, stickModeOnSend } from "@/lib/support/scroll";

const longAnswer = { anchorTop: 900, anchorHeight: 48, scrollHeight: 2000, clientHeight: 400, scrollTop: 0 };

test("a new question pins the start of the answer instead of the tail", () => {
  assert.equal(stickModeOnSend(), "pin-start");
  assert.equal(anchorMessageIndex(["user", "assistant", "user", "assistant"]), 2);
  const top = scrollTopFor("pin-start", longAnswer);
  assert.equal(top, 892);
  assert.equal(scrollTopFor("follow-end", longAnswer), 1600);
  assert.equal(scrollTopFor("paused", longAnswer), null);
  assert.equal(top !== null && top < 900, true);
  assert.equal(top !== null && top + longAnswer.clientHeight > 900 + longAnswer.anchorHeight, true);
});

test("auto-scroll pauses when the visitor reads older messages and resumes near the bottom", () => {
  assert.equal(
    stickModeAfterUserScroll({ matchesProgrammatic: true, distanceFromBottom: 800, anchorVisible: false }),
    null,
  );
  assert.equal(
    stickModeAfterUserScroll({ matchesProgrammatic: false, distanceFromBottom: 800, anchorVisible: false }),
    "paused",
  );
  assert.equal(
    stickModeAfterUserScroll({ matchesProgrammatic: false, distanceFromBottom: 12, anchorVisible: false }),
    "follow-end",
  );
  assert.equal(
    stickModeAfterUserScroll({ matchesProgrammatic: false, distanceFromBottom: 200, anchorVisible: true }),
    "pin-start",
  );
  assert.equal(anchorIsVisible({ ...longAnswer, scrollTop: 892 }), true);
  assert.equal(anchorIsVisible({ ...longAnswer, scrollTop: 0 }), false);
});
