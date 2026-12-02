import "server-only";
import { BIRYANI_CHOICES, parsePackSize, type CookIngredient, type IngredientAmount } from "./cook";
import { keywordSearch } from "./catalog";

export interface RecipeGrocery extends IngredientAmount {
  name: string;
  searchTerm: string;
  productNames?: string[];
}

export const BASE_SERVINGS = 4;

const onion = { name: "Onions", amount: 250, unit: "g", searchTerm: "onion", productNames: ["onion", "onions"] } as const;
const oil: RecipeGrocery = {
  name: "Oil", amount: 45, unit: "ml", searchTerm: "oil",
  productNames: ["sunflower oil", "groundnut oil", "rice bran oil", "vegetable oil", "canola oil", "cooking oil"],
};
const salt: RecipeGrocery = { name: "Salt", amount: 8, unit: "g", searchTerm: "salt", productNames: ["iodised salt", "table salt", "sea salt", "salt"] };
const biryaniBase: RecipeGrocery[] = [
  { name: "Basmati rice", amount: 300, unit: "g", searchTerm: "basmati rice" },
  { ...onion, productNames: [...onion.productNames] },
  { name: "Curd", amount: 150, unit: "g", searchTerm: "curd", productNames: ["curd", "dahi", "plain yogurt"] },
  { name: "Ginger-garlic paste", amount: 30, unit: "g", searchTerm: "ginger garlic paste" },
  { name: "Mint", amount: 20, unit: "g", searchTerm: "mint leaves" },
  { name: "Biryani masala", amount: 15, unit: "g", searchTerm: "biryani masala" },
  { name: "Turmeric", amount: 3, unit: "g", searchTerm: "turmeric powder" },
  oil,
  salt,
];

export const builtInRecipes = {
  "Chicken biryani": [
    biryaniBase[0],
    { name: "Chicken", amount: 600, unit: "g", searchTerm: "chicken", productNames: ["chicken curry cut", "chicken breast", "boneless chicken", "raw chicken", "chicken thighs", "chicken drumsticks"] },
    ...biryaniBase.slice(1),
  ],
  "Egg biryani": [
    biryaniBase[0],
    { name: "Eggs", amount: 4, unit: "pcs", searchTerm: "eggs", productNames: ["eggs", "egg"] },
    ...biryaniBase.slice(1),
  ],
  "Veg biryani": [
    ...biryaniBase,
    { name: "Carrots", amount: 200, unit: "g", searchTerm: "carrot", productNames: ["carrot", "carrots"] },
    { name: "Green peas", amount: 120, unit: "g", searchTerm: "green peas" },
    { name: "Potatoes", amount: 200, unit: "g", searchTerm: "potato", productNames: ["potato", "potatoes"] },
  ],
  Poha: [
    { name: "Thick poha", amount: 260, unit: "g", searchTerm: "poha", productNames: ["poha thick", "thick poha", "flattened rice"] },
    { ...onion, amount: 150, productNames: [...onion.productNames] },
    { name: "Peanuts", amount: 50, unit: "g", searchTerm: "peanuts" },
    { name: "Curry leaves", amount: 8, unit: "g", searchTerm: "curry leaves" },
    { name: "Green chilli", amount: 10, unit: "g", searchTerm: "green chilli" },
    { name: "Lemon", amount: 1, unit: "pcs", searchTerm: "lemon" },
    { name: "Turmeric", amount: 2, unit: "g", searchTerm: "turmeric powder" },
    { ...oil, amount: 30 },
    { ...salt, amount: 5 },
  ],
} satisfies Record<string, RecipeGrocery[]>;

export function identifyRecipe(query: string) {
  if (/\bbir(?:yani|iyani)\b/i.test(query)) {
    const variants = [
      /\b(?:chicken|murgh)\b/i.test(query),
      /\b(?:eggs?|anda)\b/i.test(query),
      /\b(?:veg|vegetarian|vegetables?)\b/i.test(query) && !/\bnon[- ]?veg\b/i.test(query),
    ];
    if (variants.filter(Boolean).length === 1) return BIRYANI_CHOICES[variants.indexOf(true)];
    if (/\b(?:mutton|lamb|prawn|fish|beef|paneer|mushroom|pork|shrimp)\b/i.test(query)) return null;
    return "clarify";
  }
  return /\bpoha\b/i.test(query) ? "Poha" : null;
}

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export async function findCookProducts(storeId: number, ingredients: RecipeGrocery[]): Promise<CookIngredient[]> {
  return Promise.all(ingredients.map(async ({ name, amount, unit, searchTerm, productNames }) => {
    const { cards } = await keywordSearch(storeId, searchTerm, 0, 24, { allVariants: true });
    const names = (productNames ?? [searchTerm]).map(normalize).filter(Boolean);
    const candidates = cards.flatMap((card) => {
      if (card.stock <= 0 || card.maxPerOrder <= 0) return [];
      const productName = normalize(card.name);
      if (/\b(?:ready meal|ready to eat|chips|hair|dog food|cat food)\b/.test(productName)) return [];
      if (!names.some((term) => ` ${productName} `.includes(` ${term} `))) return [];
      const pack = parsePackSize(card.unit);
      return pack?.unit === unit ? [{ card, packAmount: pack.amount }] : [];
    });
    return { name, amount, unit, candidates };
  }));
}
