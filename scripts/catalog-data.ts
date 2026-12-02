// Product line format: "Name | Brand | unit:mrp, unit:mrp | tag tag tag"
export interface SeedCategory {
  name: string;
  emoji: string;
  subs: { name: string; emoji: string; items: string[] }[];
}

export const STORES = [
  { name: "Tezly Gachibowli", type: "express", lat: 17.4401, lng: 78.3489, radiusM: 3500, prep: 4, stress: 1 },
  { name: "Tezly Madhapur", type: "express", lat: 17.4483, lng: 78.3915, radiusM: 3500, prep: 5, stress: 2 },
  { name: "Tezly Kondapur", type: "express", lat: 17.4615, lng: 78.3635, radiusM: 3000, prep: 4, stress: 0 },
  { name: "Tezly Mega (long-tail)", type: "longtail", lat: 17.4474, lng: 78.3762, radiusM: 8000, prep: 8, stress: 0 },
] as const;

export const RIDERS = ["Ravi", "Imran", "Suresh", "Kiran", "Anil", "Farhan", "Venkat", "Rahul"];

export const CATALOG: SeedCategory[] = [
  {
    name: "Dairy, Bread & Eggs", emoji: "🥛",
    subs: [
      { name: "Milk", emoji: "🥛", items: [
        "Toned Milk | DailyDew | 500 ml:29, 1 l:56 | milk dairy toned",
        "Full Cream Milk | DailyDew | 500 ml:35, 1 l:68 | milk dairy full cream",
        "Buffalo Milk | Gokul Farms | 450 ml:62 | milk buffalo dairy",
        "A2 Cow Milk | Gokul Farms | 500 ml:55 | milk a2 cow dairy",
        "Double Toned Milk | DailyDew | 500 ml:26 | milk dairy low fat",
        "High Protein Milk | FitMoo | 3 x 250 ml:297 | milk protein shake",
        "Lactose Free Milk | FitMoo | 1 l:110 | milk lactose free",
      ]},
      { name: "Curd & Yogurt", emoji: "🍶", items: [
        "Fresh Curd | DailyDew | 400 g:35, 1 kg:80 | curd dahi yogurt",
        "Greek Yogurt Plain | FitMoo | 100 g:55 | yogurt greek protein",
        "Mishti Doi | Gokul Farms | 200 g:40 | sweet curd dessert",
        "Probiotic Lassi | DailyDew | 200 ml:25 | lassi drink",
        "Buttermilk Masala | DailyDew | 200 ml:15 | chaas buttermilk",
      ]},
      { name: "Butter, Cheese & Paneer", emoji: "🧀", items: [
        "Salted Butter | Gokul Farms | 100 g:58, 500 g:285 | butter",
        "Fresh Paneer | DailyDew | 200 g:95, 500 g:225 | paneer cottage cheese",
        "Cheese Slices | CheeseCraft | 200 g:150 | cheese slices sandwich",
        "Mozzarella Shredded | CheeseCraft | 200 g:210 | cheese pizza mozzarella",
        "Cow Ghee | Gokul Farms | 500 ml:340, 1 l:660 | ghee",
        "Fresh Cream | DailyDew | 250 ml:75 | cream cooking",
      ]},
      { name: "Bread & Eggs", emoji: "🍞", items: [
        "White Bread | Bake House | 400 g:45 | bread white sandwich",
        "Brown Bread | Bake House | 400 g:55 | bread brown wheat",
        "Multigrain Bread | Bake House | 450 g:65 | bread multigrain",
        "Pav Buns | Bake House | 6 pcs:35 | pav buns bread",
        "Farm Eggs | FreshNest | 6 pcs:54, 12 pcs:104 | eggs",
        "Brown Eggs | FreshNest | 6 pcs:72 | eggs brown",
        "Burger Buns | Bake House | 4 pcs:40 | buns burger",
      ]},
    ],
  },
  {
    name: "Fruits & Vegetables", emoji: "🥦",
    subs: [
      { name: "Fresh Vegetables", emoji: "🥕", items: [
        "Onion | FreshNest | 1 kg:45, 2 kg:85 | onion vegetables",
        "Tomato | FreshNest | 500 g:25, 1 kg:48 | tomato vegetables",
        "Potato | FreshNest | 1 kg:38 | potato aloo vegetables",
        "Green Chilli | FreshNest | 100 g:12 | chilli vegetables spicy",
        "Coriander Leaves | FreshNest | 100 g:15 | coriander dhania herbs",
        "Ginger | FreshNest | 100 g:18 | ginger adrak",
        "Garlic | FreshNest | 100 g:30 | garlic lahsun",
        "Capsicum Green | FreshNest | 250 g:30 | capsicum bell pepper",
        "Carrot | FreshNest | 500 g:35 | carrot gajar",
        "Spinach | FreshNest | 250 g:25 | spinach palak greens",
        "Cauliflower | FreshNest | 1 pc:40 | cauliflower gobi",
        "Lemon | FreshNest | 4 pcs:20 | lemon nimbu citrus",
        "Cucumber | FreshNest | 500 g:28 | cucumber salad",
        "Mushroom Button | FreshNest | 200 g:55 | mushroom",
      ]},
      { name: "Fresh Fruits", emoji: "🍎", items: [
        "Banana Robusta | FreshNest | 6 pcs:48 | banana fruit",
        "Apple Shimla | FreshNest | 4 pcs:160 | apple fruit",
        "Pomegranate | FreshNest | 2 pcs:140 | pomegranate anar fruit",
        "Papaya | FreshNest | 1 pc:60 | papaya fruit",
        "Orange Nagpur | FreshNest | 1 kg:110 | orange citrus fruit",
        "Grapes Green | FreshNest | 500 g:90 | grapes fruit",
        "Watermelon | FreshNest | 1 pc:85 | watermelon summer fruit",
        "Avocado | FreshNest | 1 pc:149 | avocado exotic fruit",
      ]},
      { name: "Herbs & Exotic", emoji: "🌿", items: [
        "Mint Leaves | FreshNest | 50 g:12 | mint pudina herbs",
        "Curry Leaves | FreshNest | 50 g:10 | curry leaves herbs",
        "Broccoli | FreshNest | 1 pc:75 | broccoli exotic",
        "Zucchini | FreshNest | 250 g:60 | zucchini exotic",
        "Cherry Tomato | FreshNest | 200 g:70 | cherry tomato salad",
        "Baby Corn | FreshNest | 200 g:45 | baby corn",
      ]},
    ],
  },
  {
    name: "Atta, Rice & Dal", emoji: "🌾",
    subs: [
      { name: "Atta & Flours", emoji: "🌾", items: [
        "Whole Wheat Atta | Annapurna Mills | 5 kg:285, 10 kg:545 | atta wheat flour roti",
        "Multigrain Atta | Annapurna Mills | 5 kg:340 | atta multigrain flour",
        "Maida | Annapurna Mills | 1 kg:55 | maida flour baking",
        "Besan | Annapurna Mills | 500 g:70 | besan gram flour",
        "Rava Sooji | Annapurna Mills | 500 g:42 | rava sooji semolina upma",
      ]},
      { name: "Rice", emoji: "🍚", items: [
        "Basmati Rice Classic | Royal Grain | 1 kg:160, 5 kg:750 | rice basmati biryani",
        "Sona Masoori Rice | Royal Grain | 5 kg:420 | rice sona masoori",
        "Brown Rice | Royal Grain | 1 kg:150 | rice brown healthy",
        "Idli Rice | Royal Grain | 1 kg:70 | rice idli dosa",
        "Poha Thick | Royal Grain | 500 g:45 | poha flattened rice breakfast",
      ]},
      { name: "Dals & Pulses", emoji: "🫘", items: [
        "Toor Dal | Annapurna Mills | 1 kg:175 | dal toor arhar lentils",
        "Moong Dal | Annapurna Mills | 1 kg:160 | dal moong lentils",
        "Chana Dal | Annapurna Mills | 1 kg:110 | dal chana lentils",
        "Masoor Dal | Annapurna Mills | 1 kg:120 | dal masoor red lentils",
        "Rajma | Annapurna Mills | 500 g:95 | rajma kidney beans",
        "Kabuli Chana | Annapurna Mills | 500 g:90 | chickpeas chole",
        "Urad Dal | Annapurna Mills | 500 g:85 | urad dal idli",
      ]},
    ],
  },
  {
    name: "Oil, Masala & Sauces", emoji: "🫙",
    subs: [
      { name: "Cooking Oil", emoji: "🛢️", items: [
        "Sunflower Oil | GoldDrop | 1 l:165, 5 l:790 | oil sunflower cooking",
        "Groundnut Oil | GoldDrop | 1 l:210 | oil groundnut peanut",
        "Mustard Oil | GoldDrop | 1 l:185 | oil mustard",
        "Extra Virgin Olive Oil | Oliva | 500 ml:599 | oil olive salad",
        "Rice Bran Oil | GoldDrop | 1 l:175 | oil rice bran",
      ]},
      { name: "Masala & Spices", emoji: "🌶️", items: [
        "Turmeric Powder | Masala Mantra | 100 g:38 | haldi turmeric spice",
        "Red Chilli Powder | Masala Mantra | 100 g:45 | chilli powder spice",
        "Garam Masala | Masala Mantra | 100 g:75 | garam masala spice",
        "Coriander Powder | Masala Mantra | 100 g:35 | dhania powder spice",
        "Cumin Seeds | Masala Mantra | 100 g:60 | jeera cumin spice",
        "Paneer Butter Masala Mix | Masala Mantra | 50 g:55 | masala mix paneer curry",
        "Biryani Masala | Masala Mantra | 50 g:65 | biryani masala spice",
        "Kasuri Methi | Masala Mantra | 25 g:40 | kasuri methi fenugreek",
        "Iodised Salt | Sea Crystal | 1 kg:28 | salt namak",
        "Sugar | Sweet Valley | 1 kg:52 | sugar cheeni",
      ]},
      { name: "Sauces & Spreads", emoji: "🍅", items: [
        "Tomato Ketchup | Saucy | 950 g:145 | ketchup sauce",
        "Green Chutney | Saucy | 200 g:70 | chutney mint dip",
        "Mayonnaise Eggless | Saucy | 250 g:99 | mayonnaise mayo",
        "Peanut Butter Crunchy | NutJoy | 340 g:199 | peanut butter spread",
        "Mixed Fruit Jam | Sweet Valley | 500 g:150 | jam spread",
        "Honey | Bee Pure | 500 g:225 | honey",
        "Soy Sauce | Wok Star | 200 ml:65 | soy sauce chinese",
        "Pasta Sauce Arrabbiata | Oliva | 400 g:199 | pasta sauce italian",
      ]},
    ],
  },
  {
    name: "Snacks & Munchies", emoji: "🍿",
    subs: [
      { name: "Chips & Namkeen", emoji: "🥔", items: [
        "Salted Potato Chips | Crunchy Co | 52 g:20, 130 g:50 | chips snacks",
        "Masala Potato Chips | Crunchy Co | 52 g:20 | chips spicy snacks",
        "Aloo Bhujia | Desi Crunch | 400 g:110 | bhujia namkeen snacks",
        "Peri Peri Nachos | Crunchy Co | 150 g:99 | nachos snacks party",
        "Roasted Peanuts | NutJoy | 200 g:60 | peanuts snacks",
        "Popcorn Butter | Crunchy Co | 3 x 30 g:75 | popcorn movie snacks",
        "Khakhra Methi | Desi Crunch | 200 g:70 | khakhra healthy snacks",
      ]},
      { name: "Biscuits & Cookies", emoji: "🍪", items: [
        "Glucose Biscuits | Bake House | 800 g:100 | biscuits tea",
        "Choco Chip Cookies | Choco Lane | 150 g:60 | cookies chocolate",
        "Marie Biscuits | Bake House | 250 g:35 | biscuits marie tea",
        "Digestive Oats Cookies | Bake House | 250 g:75 | cookies oats healthy",
        "Cream Biscuits Orange | Choco Lane | 120 g:30 | biscuits cream",
      ]},
      { name: "Chocolates & Sweets", emoji: "🍫", items: [
        "Milk Chocolate Bar | Choco Lane | 50 g:50 | chocolate",
        "Dark Chocolate 70% | Choco Lane | 80 g:150 | dark chocolate",
        "Gulab Jamun Tin | Sweet Valley | 1 kg:220 | gulab jamun sweets dessert",
        "Soan Papdi | Sweet Valley | 250 g:90 | soan papdi sweets",
        "Gummy Bears | Choco Lane | 100 g:80 | candy gummies kids",
      ]},
    ],
  },
  {
    name: "Cold Drinks & Juices", emoji: "🧃",
    subs: [
      { name: "Soft Drinks", emoji: "🥤", items: [
        "Cola | FizzUp | 750 ml:40, 2 l:95 | cola soft drink",
        "Lemon Soda | FizzUp | 750 ml:40 | soda lemon drink",
        "Orange Fizz | FizzUp | 750 ml:40 | orange soda drink",
        "Diet Cola Can | FizzUp | 300 ml:40 | diet cola zero sugar",
        "Ginger Ale | FizzUp | 300 ml:60 | ginger ale mixer",
      ]},
      { name: "Juices & Drinks", emoji: "🧃", items: [
        "Mixed Fruit Juice | Real Squeeze | 1 l:125 | juice fruit",
        "Orange Juice No Added Sugar | Real Squeeze | 1 l:150 | juice orange",
        "Tender Coconut Water | Real Squeeze | 200 ml:50 | coconut water",
        "Mango Drink | Real Squeeze | 600 ml:40 | mango drink",
        "Cold Coffee | Brew Lab | 200 ml:60 | cold coffee",
        "Energy Drink | Hydra | 250 ml:115 | energy drink",
        "Packaged Water | Hydra | 1 l:20, 5 l:75 | water mineral",
      ]},
    ],
  },
  {
    name: "Tea, Coffee & Breakfast", emoji: "☕",
    subs: [
      { name: "Tea & Coffee", emoji: "🍵", items: [
        "Assam Tea | Chai Bagh | 250 g:140, 500 g:270 | tea chai",
        "Green Tea Bags | Chai Bagh | 25 bags:165 | green tea healthy",
        "Masala Chai Premix | Chai Bagh | 10 sachets:120 | chai masala instant",
        "Instant Coffee | Brew Lab | 50 g:180 | coffee instant",
        "Filter Coffee Powder | Brew Lab | 200 g:160 | filter coffee south indian",
      ]},
      { name: "Breakfast Cereals", emoji: "🥣", items: [
        "Corn Flakes | Morning Glory | 475 g:190 | cornflakes cereal breakfast",
        "Rolled Oats | Morning Glory | 1 kg:199 | oats breakfast healthy",
        "Chocolate Muesli | Morning Glory | 500 g:340 | muesli cereal",
        "Upma Instant Mix | Morning Glory | 200 g:70 | upma breakfast instant",
        "Dosa Batter | FreshNest | 1 kg:80 | dosa idli batter breakfast",
      ]},
    ],
  },
  {
    name: "Instant & Frozen Food", emoji: "🍜",
    subs: [
      { name: "Noodles & Pasta", emoji: "🍝", items: [
        "Masala Instant Noodles | Wok Star | 4 x 70 g:60 | noodles instant maggi",
        "Hakka Noodles | Wok Star | 150 g:45 | noodles chinese hakka",
        "Penne Pasta | Oliva | 500 g:120 | pasta penne italian",
        "Spaghetti | Oliva | 500 g:130 | pasta spaghetti",
        "Cup Noodles Spicy | Wok Star | 70 g:50 | noodles cup instant",
      ]},
      { name: "Frozen Food", emoji: "🧊", items: [
        "Frozen Green Peas | ChillPack | 500 g:95 | peas frozen matar",
        "Veg Momos | ChillPack | 10 pcs:149 | momos frozen snacks",
        "French Fries | ChillPack | 420 g:120 | fries frozen snacks",
        "Aloo Tikki | ChillPack | 400 g:110 | tikki frozen snacks",
        "Vanilla Ice Cream | ChillPack | 700 ml:199 | ice cream dessert",
        "Chocolate Ice Cream Cone | ChillPack | 110 ml:50 | ice cream cone",
      ]},
      { name: "Ready to Eat", emoji: "🍛", items: [
        "Dal Makhani Ready Meal | Ghar Ka Khana | 300 g:125 | ready to eat dal",
        "Paneer Tikka Masala Ready Meal | Ghar Ka Khana | 285 g:150 | ready to eat paneer",
        "Veg Biryani Ready Meal | Ghar Ka Khana | 300 g:140 | ready to eat biryani",
        "Instant Poha Cup | Ghar Ka Khana | 80 g:45 | poha instant breakfast",
      ]},
    ],
  },
  {
    name: "Meat, Fish & Eggs", emoji: "🍗",
    subs: [
      { name: "Chicken & Mutton", emoji: "🍗", items: [
        "Chicken Curry Cut | FreshCut | 500 g:189 | chicken meat curry",
        "Chicken Breast Boneless | FreshCut | 450 g:259 | chicken boneless protein",
        "Chicken Mince | FreshCut | 450 g:229 | chicken keema mince",
        "Mutton Curry Cut | FreshCut | 500 g:499 | mutton goat meat",
      ]},
      { name: "Fish & Seafood", emoji: "🐟", items: [
        "Rohu Fish Curry Cut | FreshCut | 500 g:220 | fish rohu",
        "Prawns Medium Cleaned | FreshCut | 250 g:299 | prawns seafood",
        "Seer Fish Steaks | FreshCut | 250 g:399 | fish seer surmai",
      ]},
    ],
  },
  {
    name: "Baby Care", emoji: "🍼",
    subs: [
      { name: "Diapers & Wipes", emoji: "🧷", items: [
        "Baby Diapers Medium | Tiny Toes | 40 pcs:699 | diapers baby",
        "Baby Diapers Large | Tiny Toes | 36 pcs:719 | diapers baby",
        "Baby Wipes Aloe | Tiny Toes | 72 pcs:199 | wipes baby",
      ]},
      { name: "Baby Food & Care", emoji: "🍼", items: [
        "Rice Cereal Stage 1 | Tiny Toes | 300 g:240 | baby food cereal",
        "Baby Lotion | Tiny Toes | 200 ml:225 | baby lotion",
        "Baby Shampoo Tear Free | Tiny Toes | 200 ml:210 | baby shampoo",
      ]},
    ],
  },
  {
    name: "Personal Care", emoji: "🧴",
    subs: [
      { name: "Bath & Body", emoji: "🧼", items: [
        "Neem Soap | Neem Tree | 4 x 100 g:140 | soap bath neem",
        "Body Wash Citrus | Sparkle | 250 ml:199 | body wash shower",
        "Hand Wash Refill | Sparkle | 750 ml:125 | hand wash",
        "Moisturising Lotion | Sparkle | 400 ml:299 | lotion body",
      ]},
      { name: "Hair & Oral Care", emoji: "🪥", items: [
        "Anti Dandruff Shampoo | Sparkle | 340 ml:325 | shampoo hair",
        "Coconut Hair Oil | Neem Tree | 300 ml:150 | hair oil coconut",
        "Toothpaste Herbal | Neem Tree | 150 g:99 | toothpaste oral",
        "Toothbrush Soft | Sparkle | 4 pcs:120 | toothbrush oral",
      ]},
      { name: "Health & Wellness", emoji: "💊", items: [
        "Antiseptic Liquid | Sparkle | 500 ml:199 | antiseptic first aid",
        "Bandage Strips | Sparkle | 20 pcs:45 | bandage first aid",
        "ORS Lemon | Hydra | 4 sachets:80 | ors hydration",
        "Vitamin C Chewables | Bee Pure | 60 tabs:299 | vitamin c immunity",
      ]},
    ],
  },
  {
    name: "Cleaning & Household", emoji: "🧽",
    subs: [
      { name: "Detergents & Dishwash", emoji: "🫧", items: [
        "Detergent Powder | Sparkle | 1 kg:120, 4 kg:450 | detergent laundry",
        "Liquid Detergent Front Load | Sparkle | 1 l:230 | detergent liquid laundry",
        "Dishwash Liquid Lemon | Sparkle | 750 ml:160 | dishwash utensils",
        "Dishwash Bar | Sparkle | 3 x 200 g:60 | dishwash bar",
      ]},
      { name: "Cleaners & Essentials", emoji: "🧹", items: [
        "Floor Cleaner Pine | Sparkle | 1 l:199 | floor cleaner",
        "Toilet Cleaner | Sparkle | 500 ml:110 | toilet cleaner",
        "Garbage Bags Medium | EcoWrap | 30 pcs:99 | garbage bags",
        "Kitchen Towels | EcoWrap | 2 rolls:120 | tissue kitchen",
        "Aluminium Foil | EcoWrap | 9 m:110 | foil kitchen",
        "Mosquito Repellent Refill | Sparkle | 45 ml:85 | mosquito repellent",
      ]},
    ],
  },
  {
    name: "Pet Care", emoji: "🐾",
    subs: [
      { name: "Dog & Cat Food", emoji: "🐶", items: [
        "Dog Food Adult Chicken | Happy Paws | 1.2 kg:399 | dog food pet",
        "Cat Food Ocean Fish | Happy Paws | 1.2 kg:429 | cat food pet",
        "Dog Treats Chew Sticks | Happy Paws | 200 g:199 | dog treats pet",
      ]},
    ],
  },
  {
    name: "Stationery & Electronics", emoji: "🔌",
    subs: [
      { name: "Stationery", emoji: "✏️", items: [
        "Ball Pens Blue | WriteRight | 5 pcs:50 | pen stationery",
        "Notebook Ruled A4 | WriteRight | 1 pc:80 | notebook stationery",
        "Sticky Notes | WriteRight | 100 sheets:60 | sticky notes office",
      ]},
      { name: "Electronics", emoji: "🔋", items: [
        "AA Batteries | VoltMax | 4 pcs:120 | batteries",
        "USB-C Cable 1 m | VoltMax | 1 pc:299 | cable charger usb",
        "LED Bulb 9W | VoltMax | 1 pc:110 | bulb led light",
      ]},
    ],
  },
];
