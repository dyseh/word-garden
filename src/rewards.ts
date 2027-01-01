export const collection = {
  hat: [
    { name: "No hat", at: 0 },
    { name: "Straw hat", at: 1 },
    { name: "Berry cap", at: 8 },
    { name: "Gold crown", at: 50 },
  ],
  outfit: [
    { name: "Green tee", at: 0 },
    { name: "Overalls", at: 2 },
    { name: "Raincoat", at: 12 },
    { name: "Striped jumper", at: 30 },
  ],
  home: [
    { name: "Red barn", at: 0 },
    { name: "Blue cottage", at: 4 },
    { name: "Honey house", at: 18 },
    { name: "Plum lodge", at: 75 },
  ],
  decor: [
    { name: "Grass", at: 0 },
    { name: "Daisies", at: 5 },
    { name: "Mushrooms", at: 15 },
    { name: "Sunflowers", at: 40 },
  ],
} as const;
export const animals = [
  { name: "Hen", at: 0 },
  { name: "Chick", at: 3 },
  { name: "Sheep", at: 6 },
  { name: "Cow", at: 10 },
  { name: "Duck", at: 25 },
  { name: "Piglet", at: 60 },
] as const;
export const maxHearts = 3;
export const snacks = [
  { crop: 0, name: "Carrot" },
  { crop: 2, name: "Corn" },
  { crop: 3, name: "Berry" },
  { crop: 5, name: "Pumpkin" },
] as const;

export function snackOrder(hearts: number, random = Math.random) {
  const order: number[] = [];
  const length = Math.min(2 + hearts, snacks.length);
  while (order.length < length) {
    const choices = snacks.filter((s) => s.crop !== order.at(-1));
    order.push(choices[Math.floor(random() * choices.length)].crop);
  }
  return order;
}
export const rewards = [...Object.values(collection).flat(), ...animals].sort(
  (a, b) => a.at - b.at,
);
export type Look = Record<keyof typeof collection, number>;
export const original: Look = { hat: 0, outfit: 0, home: 0, decor: 0 };
export const slots = Object.keys(collection) as (keyof Look)[];
export function validLook(look: Look, plants: number) {
  return (
    !!look &&
    typeof look === "object" &&
    slots.every(
      (key) =>
        Number.isInteger(look[key]) && collection[key][look[key]]?.at <= plants,
    )
  );
}
