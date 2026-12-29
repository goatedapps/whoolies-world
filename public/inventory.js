import { VENDING_PRODUCTS, SQUISHY_PRODUCTS } from "./campus.js";

export const SLOT_COUNT = 5;
const racket = { kind: "racket" };
export function normalizeInventory(data) {
  if (!data || !Array.isArray(data.slots))
    return {
      slots: [racket, { kind: "card" }, null, null, null],
      selected: 0,
      equipped: true,
      droppedCard: null,
    };
  const inventory = {
    slots: [racket, null, null, null, null],
    selected: Number.isInteger(data.selected)
      ? Math.max(0, Math.min(SLOT_COUNT - 1, data.selected))
      : 0,
    equipped: Boolean(data.equipped),
    droppedCard: null,
  };
  let card = false;
  for (let i = 1; i < SLOT_COUNT; i++) {
    const item = data.slots[i];
    if (item?.kind === "card" && !card) {
      inventory.slots[i] = { kind: "card" };
      card = true;
    } else if (
      (item?.kind === "food" || item?.kind === "squishy") &&
      Number.isInteger(item.product) &&
      (item.kind === "squishy" ? SQUISHY_PRODUCTS : VENDING_PRODUCTS)[item.product]
    )
      inventory.slots[i] = { kind: item.kind, product: item.product };
  }
  if (
    !card &&
    Number.isFinite(data.droppedCard?.x) &&
    Number.isFinite(data.droppedCard?.z)
  )
    inventory.droppedCard = { x: data.droppedCard.x, z: data.droppedCard.z };
  else if (!card) {
    const slot = inventory.slots.findIndex((item, i) => i > 0 && !item);
    if (slot >= 0) inventory.slots[slot] = { kind: "card" };
  }
  if (inventory.selected !== 0) inventory.equipped = false;
  return inventory;
}
export const hasCard = (inventory) =>
  inventory.slots.some((item) => item?.kind === "card");
export const freeSlot = (inventory) =>
  inventory.slots.findIndex((item, i) => i > 0 && !item);
export function buyItem(inventory, product, kind = "food") {
  const catalog = kind === "squishy" ? SQUISHY_PRODUCTS : VENDING_PRODUCTS;
  if (!Number.isInteger(product) || !catalog[product])
    return "Choose a valid product.";
  if (!hasCard(inventory)) return "You need your credit card to purchase items.";
  const slot = freeSlot(inventory);
  if (slot < 0) return "Your five inventory slots are full.";
  inventory.slots[slot] = { kind: kind === "squishy" ? "squishy" : "food", product };
  return null;
}
export function selectSlot(inventory, index) {
  if (!Number.isInteger(index) || index < 0 || index >= SLOT_COUNT) return;
  inventory.equipped =
    index === 0 && (inventory.selected !== 0 || !inventory.equipped);
  inventory.selected = index;
}
export function equipForMatch(inventory) {
  inventory.selected = 0;
  inventory.equipped = true;
}
export function takeFood(inventory, index) {
  const item = inventory.slots[index];
  if (item?.kind !== "food") return null;
  inventory.slots[index] = null;
  return item.product;
}
export function discardSquishy(inventory) {
  if (inventory.slots[inventory.selected]?.kind !== "squishy") return false;
  inventory.slots[inventory.selected] = null;
  return true;
}
export function dropCard(inventory, x, z) {
  const slot = inventory.slots.findIndex((item) => item?.kind === "card");
  if (slot < 0) return false;
  inventory.slots[slot] = null;
  inventory.droppedCard = { x, z };
  return true;
}
export function canPickUpCard(inventory, x, z) {
  return Boolean(
    inventory.droppedCard &&
    Math.hypot(x - inventory.droppedCard.x, z - inventory.droppedCard.z) < 2.5,
  );
}
export function pickUpCard(inventory, x, z) {
  if (!canPickUpCard(inventory, x, z)) return false;
  const slot = freeSlot(inventory);
  if (slot < 0) return false;
  inventory.slots[slot] = { kind: "card" };
  inventory.droppedCard = null;
  return true;
}
