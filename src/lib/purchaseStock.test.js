// Run: node src/lib/purchaseStock.test.js
import assert from "node:assert/strict";
import { reversePurchase } from "./purchaseStock.js";

const mk = () => [
  { id: "c0", itemId: "i", countDate: "2026-12-01", quantity: 100, note: "" }, // physical
  { id: "c1", itemId: "i", countDate: "2026-12-05", quantity: 150, note: "Purchase +50 from A", purchaseId: "p1" },
  { id: "c2", itemId: "i", countDate: "2026-12-07", quantity: 180, note: "Purchase +30 from A", purchaseId: "p2" },
  { id: "c3", itemId: "i", countDate: "2026-12-09", quantity: 400, note: "" }, // later physical count
  { id: "c4", itemId: "i", countDate: "2026-12-10", quantity: 410, note: "Purchase +10 from B", purchaseId: "p3" },
  { id: "x", itemId: "other", countDate: "2026-12-06", quantity: 7, note: "" },
];

// Remove p1 (+50): its count goes, c2 drops by 50, stops at physical c3; other items untouched.
let w = mk();
let ops = reversePurchase(w, { id: "p1", countId: "c1", itemId: "i", quantity: 50 });
assert.deepEqual(ops, [{ type: "update", id: "c2", quantity: 130 }, { type: "delete", id: "c1" }]);
assert.equal(w.find((c) => c.id === "c3").quantity, 400);

// Last purchase before a physical count: nothing after it shifts.
w = mk();
ops = reversePurchase(w, { id: "p2", countId: "c2", itemId: "i", quantity: 30 });
assert.deepEqual(ops, [{ type: "delete", id: "c2" }]);

// Chain after the physical count is shifted only up to the end.
w = mk();
ops = reversePurchase(w, { id: "p3", countId: "c4", itemId: "i", quantity: 10 });
assert.deepEqual(ops, [{ type: "delete", id: "c4" }]);

// Older purchase without countId is found by note; one with a missing countId is NOT guessed.
w = mk();
w[1].purchaseId = undefined;
ops = reversePurchase(w, { id: "old", itemId: "i", date: "2026-12-05", quantity: 50 });
assert.equal(ops.at(-1).id, "c1");
assert.deepEqual(reversePurchase(mk(), { id: "z", countId: "gone", itemId: "i", date: "2026-12-05", quantity: 50 }), []);

// Quantity never goes below zero.
w = [{ id: "a", itemId: "i", countDate: "2026-12-01", quantity: 5, note: "Purchase +50", purchaseId: "p" }, { id: "b", itemId: "i", countDate: "2026-12-02", quantity: 20, note: "Purchase +10", purchaseId: "q" }];
assert.equal(reversePurchase(w, { id: "p", countId: "a", itemId: "i", quantity: 50 })[0].quantity, 0);
console.log("ok");
