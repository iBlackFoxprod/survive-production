import { describe, expect, it } from "vitest";
import { freshDb, type Db } from "../_shared/db.js";
import { schema, v1, type AppVersion } from "./shared.js";
import * as broken from "./broken.js";
import { steps, v2, v3 } from "./fixed.js";

/** Every version that is live at this point must be able to write and read. */
async function expectAllWork(db: Db, live: AppVersion[]) {
  for (const app of live) {
    const id = await app.createUser(db, "Salma Benali");
    for (const reader of live) {
      expect(await reader.getUserName(db, id)).toBe("Salma Benali");
    }
  }
}

describe("safe-migrations: renaming a column during a rolling deploy", () => {
  it("BROKEN: a direct rename breaks the v1 servers that are still running", async () => {
    const db = await freshDb(schema);
    await v1.createUser(db, "Youssef Amrani");

    await db.exec(broken.migration);

    await expect(v1.createUser(db, "New signup")).rejects.toThrow(/column "name"/);
    await expect(v1.getUserName(db, 1)).rejects.toThrow(/column "name"/); // 🔥 outage until v2 is everywhere
  });

  it("FIXED: expand/contract keeps every live version working at every step", async () => {
    const db = await freshDb(schema);
    const legacyId = await v1.createUser(db, "Youssef Amrani");

    await db.exec(steps.expand);
    await expectAllWork(db, [v1]); // v1 unaffected by the new column

    // rolling deploy of v2: v1 and v2 serve traffic together
    await expectAllWork(db, [v1, v2]);

    await db.exec(steps.backfill);
    expect(await v2.getUserName(db, legacyId)).toBe("Youssef Amrani");

    // v1 fully retired; rolling deploy of v3 alongside v2
    await db.exec(steps.relax);
    await expectAllWork(db, [v2, v3]);

    // v2 retired: only v3 remains, so the old column can finally go
    await db.exec(steps.backfill); // catch rows written by v1/v2 since the first backfill
    await db.exec(steps.enforce);
    await db.exec(steps.contract);
    await expectAllWork(db, [v3]);
    expect(await v3.getUserName(db, legacyId)).toBe("Youssef Amrani");
  });
});
