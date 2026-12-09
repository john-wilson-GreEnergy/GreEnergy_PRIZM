import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildEmsNotificationList } from "./emsNotificationList";
import { TranslationStore } from "./translationStore";

const dir = mkdtempSync(join(tmpdir(), "prizm-translation-test-"));
try {
  const file = join(dir, "translations.json");
  const store = new TranslationStore(file);
  assert.equal(store.read().revision, 0);
  const codes = [{ code: 1904, desc: "EMS registry label" }];
  assert.equal(buildEmsNotificationList({}, codes, null).reference.find(r => r.code === "1904")?.description, "Translation not verified");
  assert.equal(store.save("1904", "  Test description  ", 0, "test-admin"), 1);
  assert.throws(() => store.save("1904", "Stale edit", 0, "test-admin"), /Refresh/);
  assert.throws(() => store.save("bad-code", "Invalid", 1, "test-admin"), /valid EMS code/);
  const restored = new TranslationStore(file).read();
  assert.equal(restored.history[0].actor, "test-admin");
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const result = buildEmsNotificationList({}, codes, null, Date.now(), restored.entries);
  assert.deepEqual(result.reference.find(r => r.code === "1904"), {
    code: "1904", label: "EMS registry label", description: "Test description",
  });
  console.log("PASS EMS translation persistence, exact-code overrides, audit actor and revision conflicts");
} finally {
  rmSync(dir, { recursive: true });
}
