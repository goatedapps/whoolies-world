import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeInventory,
  buyItem,
  takeFood,
  discardSquishy,
  dropCard,
  pickUpCard,
  hasCard,
  selectSlot,
  equipForMatch,
  refreshAllowance,
  vendingPrice,
  collectFridgeDrink,
} from "../public/inventory.js";
import {
  beginConsumption,
  normalizeStamina,
  recharge,
  SQUISHY_PRODUCTS,
  FOOD_PRODUCTS,
  VENDING_PRODUCTS,
  isDrinkProduct,
} from "../public/campus.js";

test("five slots preserve the racket, and vending requires a credit card", () => {
  const bag = normalizeInventory();
  assert.equal(bag.slots.length, 5);
  assert.equal(bag.slots[0].kind, "racket");
  assert.equal(dropCard(bag, 12, 3), true);
  assert.equal(hasCard(bag), false);
  assert.match(buyItem(bag, 0), /credit card/);
  assert.equal(pickUpCard(bag, 0, 0), false);
  assert.equal(pickUpCard(bag, 12, 3), true);
  assert.equal(buyItem(bag, 0), null);
  assert.equal(buyItem(bag, 1), null);
  assert.equal(buyItem(bag, 8), null);
  assert.match(buyItem(bag, 3), /full/);
  assert.equal(bag.slots[0].kind, "racket");
});
test("purchased food is stored until used and can be eaten at full stamina", () => {
  const bag = normalizeInventory(),
    stamina = normalizeStamina(null, "2026-12-27");
  const p = {};
  assert.equal(buyItem(bag, 7), null);
  assert.equal(stamina.remaining, 5);
  assert.equal(p.eatingUntil, undefined);
  const product = takeFood(bag, 2);
  assert.equal(product, 7);
  beginConsumption(p, product, 1000);
  assert.equal(p.eatingStart, 1000);
  assert.ok(p.eatingUntil > 1000);
  assert.equal(recharge(stamina, 2), 5);
});
test("racket selection toggles equipment and other slots unequip it", () => {
  const bag = normalizeInventory();
  selectSlot(bag, 0);
  assert.equal(bag.equipped, false);
  selectSlot(bag, 0);
  assert.equal(bag.equipped, true);
  selectSlot(bag, 1);
  assert.equal(bag.equipped, false);
  equipForMatch(bag);
  assert.equal(bag.equipped, true);
  assert.equal(bag.selected, 0);
});

test("squishies are reusable, survive serialization and can free an inventory slot", () => {
  const bag = normalizeInventory();
  assert.equal(buyItem(bag, 0, "squishy"), null);
  assert.equal(bag.slots[2].kind, "squishy");
  assert.equal(takeFood(bag, 2), null);
  assert.equal(normalizeInventory(JSON.parse(JSON.stringify(bag))).slots[2].kind, "squishy");
  selectSlot(bag, 2);
  assert.equal(discardSquishy(bag), true);
  assert.equal(bag.slots[2], null);
  assert.equal(buyItem(bag, 9, "squishy"), "Choose a valid product.");
  dropCard(bag, 0, 0);
  assert.match(buyItem(bag, 0, "squishy"), /credit card/);
});

test("daily allowance carries over ten percent once per UTC day and persists through rejoining", () => {
  const bag = normalizeInventory(null, 20000);
  assert.equal(bag.balance, 100);
  assert.equal(buyItem(bag, 0, "food", 20000), null);
  assert.equal(buyItem(bag, 0, "squishy", 20000), null);
  assert.equal(bag.balance, 83);
  const restored = normalizeInventory(JSON.parse(JSON.stringify(bag)), 20000);
  assert.equal(restored.balance, 83);
  assert.equal(refreshAllowance(restored, 20001), true);
  assert.equal(restored.balance, 108.3);
  assert.equal(refreshAllowance(restored, 20001), false);
  assert.equal(refreshAllowance(restored, 19999), false);
  assert.equal(normalizeInventory(JSON.parse(JSON.stringify(restored)), 20001).balance, 108.3);
  assert.equal(normalizeInventory(restored, 20003).balance, 111.08);
  assert.equal(normalizeInventory(restored, 30000).balance, 111.11);
  assert.equal(buyItem(restored, 0, "food", 20001), null);
  assert.equal(restored.balance, 98.3);
});

test("vending purchases charge only successful transactions and reject insufficient funds", () => {
  const bag = normalizeInventory();
  assert.equal(vendingPrice("food"), 10);
  assert.equal(vendingPrice("squishy"), 7);
  for (let i = 0; i < 9; i++) {
    assert.equal(buyItem(bag, 0), null);
    takeFood(bag, 2);
  }
  assert.equal(bag.balance, 10);
  assert.equal(buyItem(bag, 0, "squishy"), null);
  assert.equal(bag.balance, 3);
  assert.match(buyItem(bag, 0), /\$10/);
  assert.match(buyItem(bag, 1, "squishy"), /\$7/);
  assert.equal(bag.balance, 3);
  assert.equal(bag.slots[3], null);
});

test("both interactive slimes are reusable squishy purchases", () => {
  const bag = normalizeInventory();
  for (const [index, type] of [[7, "stretch"], [8, "crackle"]]) {
    assert.equal(SQUISHY_PRODUCTS[index].slime, type);
    assert.equal(vendingPrice("squishy", index), 8);
    assert.equal(buyItem(bag, index, "squishy"), null);
  }
  assert.equal(bag.balance, 84);
  bag.balance = 7;
  assert.match(buyItem(bag, 7, "squishy"), /\$8/);
  assert.equal(bag.balance, 7);
  assert.deepEqual(normalizeInventory(JSON.parse(JSON.stringify(bag))).slots.slice(2, 4), [{kind: "squishy", product: 7}, {kind: "squishy", product: 8}]);
});

test("fridge drinks occupy inventory slots, require no payment, and drink normally", () => {
  const bag = normalizeInventory();
  dropCard(bag, 0, 0);
  assert.equal(collectFridgeDrink(bag, 0), null);
  assert.equal(collectFridgeDrink(bag, 1), null);
  assert.equal(bag.balance, 100);
  assert.equal(collectFridgeDrink(bag, 2), "Choose a valid drink.");
  assert.match(buyItem(bag, VENDING_PRODUCTS.length), /valid product/);
  const restored = normalizeInventory(JSON.parse(JSON.stringify(bag)));
  for (const index of [1, 2]) {
    const product = takeFood(restored, index);
    assert.ok(isDrinkProduct(product));
    assert.ok(FOOD_PRODUCTS[product].imageExtension === "png");
    const player = {};
    beginConsumption(player, product, 1000);
    assert.equal(player.eatingProduct, product);
  }
});
