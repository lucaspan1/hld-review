import test from "node:test";
import assert from "node:assert/strict";
import { filterEntries, parseFlexibleDate } from "../src/collectors/dingtalk-table";

test("parseFlexibleDate supports yyyy-mm-dd and mm-dd", () => {
  const now = new Date("2026-04-02T00:00:00.000Z");
  assert.equal(parseFlexibleDate("2026-04-01", now)?.toISOString(), "2026-04-01T00:00:00.000Z");
  assert.equal(parseFlexibleDate("04-01", now)?.toISOString(), "2026-04-01T00:00:00.000Z");
});

test("filterEntries keeps recent unreviewed rows only", () => {
  const now = new Date("2026-04-02T00:00:00.000Z");
  const results = filterEntries(
    [
      {
        ticketId: "A1",
        title: "keep",
        sa: "sa",
        reviewStatus: "未评审",
        registerDate: "2026-04-01"
      },
      {
        ticketId: "A2",
        title: "old",
        sa: "sa",
        reviewStatus: "未评审",
        registerDate: "2026-03-20"
      },
      {
        ticketId: "A3",
        title: "done",
        sa: "sa",
        reviewStatus: "已评审",
        registerDate: "2026-04-01"
      }
    ],
    7,
    "未评审",
    now
  );

  assert.deepEqual(results.map((item) => item.ticketId), ["A1"]);
});
