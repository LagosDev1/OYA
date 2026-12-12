import { count } from "drizzle-orm";
import type { FoodModel } from "@oya/shared";
import { schema, type DB } from "./client.js";

/** Demo logins (OTP 123456 outside production). */
export const DEMO = {
  admin: "+2348000000001",
  customer: "+2348030000000",
  riders: ["+2349020000001", "+2349020000002", "+2349020000003"],
};

type Item = [name: string, desc: string, category: string, price: number, qty: number, model: FoodModel, color: string];

const VENDORS: {
  phone: string;
  owner: string;
  slug: string;
  name: string;
  tagline: string;
  cuisine: string;
  area: string;
  address: string;
  color: string;
  heroModel: FoodModel;
  prep: number;
  fee: number;
  rating: number;
  items: Item[];
}[] = [
  {
    phone: "+2348010000001",
    owner: "Mama Tunde",
    slug: "mama-tunde-kitchen",
    name: "Mama Tunde's Kitchen",
    tagline: "Party jollof every day of the week",
    cuisine: "Rice & stews",
    area: "Oja Oba",
    address: "12 Oja Oba Road, beside First Bank",
    color: "#C2410C",
    heroModel: "rice",
    prep: 20,
    fee: 500,
    rating: 4.8,
    items: [
      ["Party Jollof + Chicken", "Smoky firewood jollof, fried chicken, coleslaw", "Rice", 3500, 24, "rice", "#D9480F"],
      ["Fried Rice + Turkey", "Mixed veg fried rice with peppered turkey", "Rice", 4200, 15, "rice", "#CA8A04"],
      ["White Rice & Ofada Stew", "Ofada sauce with assorted meat", "Rice", 3000, 10, "rice", "#F5F5F4"],
      ["Dodo Side", "Sweet ripe plantain, fried golden", "Sides", 800, 40, "plantain", "#F59E0B"],
      ["Chapman", "House chapman, chilled", "Drinks", 1200, 30, "drink", "#B91C1C"],
    ],
  },
  {
    phone: "+2348010000002",
    owner: "Iya Basira",
    slug: "iya-basira-amala",
    name: "Iya Basira Amala Spot",
    tagline: "Amala, gbegiri, ewedu — the real abula",
    cuisine: "Swallow & soups",
    area: "Station Road",
    address: "3 Station Road, opposite the motor park",
    color: "#7C2D12",
    heroModel: "soup",
    prep: 15,
    fee: 400,
    rating: 4.9,
    items: [
      ["Amala + Abula", "Amala with gbegiri, ewedu and stew, 2 meat", "Swallow", 2500, 30, "soup", "#4D7C0F"],
      ["Pounded Yam + Egusi", "Smooth iyan, egusi with goat meat", "Swallow", 3200, 18, "soup", "#CA8A04"],
      ["Eba + Okra", "Garri with draw soup and fish", "Swallow", 2200, 20, "soup", "#65A30D"],
      ["Extra Assorted", "Shaki, ponmo and beef", "Sides", 1000, 50, "skewer", "#78350F"],
      ["Zobo", "Hibiscus, ginger and pineapple", "Drinks", 700, 40, "drink", "#9F1239"],
    ],
  },
  {
    phone: "+2348010000003",
    owner: "Mallam Musa",
    slug: "mallam-musa-suya",
    name: "Mallam Musa Suya",
    tagline: "Yaji fire on the grill from 5pm",
    cuisine: "Grills & suya",
    area: "Under Bridge",
    address: "Under Bridge junction, by the filling station",
    color: "#9A3412",
    heroModel: "skewer",
    prep: 12,
    fee: 500,
    rating: 4.7,
    items: [
      ["Beef Suya (₦2k pack)", "Thin-sliced beef, yaji, onions and tomato", "Suya", 2000, 40, "skewer", "#92400E"],
      ["Chicken Suya", "Spicy grilled chicken skewers", "Suya", 2500, 25, "skewer", "#B45309"],
      ["Ram Suya", "Fatty, smoky ram — limited", "Suya", 3500, 8, "skewer", "#7C2D12"],
      ["Kilishi", "Dried spiced beef jerky", "Snacks", 1500, 20, "skewer", "#57534E"],
      ["Kunu", "Millet drink, chilled", "Drinks", 500, 30, "drink", "#E7E5E4"],
    ],
  },
  {
    phone: "+2348010000004",
    owner: "Funmi",
    slug: "crunchy-corner",
    name: "Crunchy Corner",
    tagline: "Pies, puff-puff and burgers, hot from the oven",
    cuisine: "Pastries & fast food",
    area: "School Junction",
    address: "School Junction, near the Polytechnic gate",
    color: "#B45309",
    heroModel: "pastry",
    prep: 10,
    fee: 400,
    rating: 4.5,
    items: [
      ["Meat Pie", "Buttery crust, minced beef and potato", "Pastries", 700, 60, "pastry", "#D97706"],
      ["Chicken Pie", "Creamy chicken filling", "Pastries", 900, 35, "pastry", "#EAB308"],
      ["Puff-Puff (10 pcs)", "Soft, sweet and fluffy", "Pastries", 600, 50, "pastry", "#CA8A04"],
      ["Beef Burger", "Grilled patty, cheese, house sauce", "Burgers", 3800, 12, "burger", "#92400E"],
      ["Chicken Burger", "Crispy chicken, lettuce, mayo", "Burgers", 3500, 12, "burger", "#B45309"],
      ["Fresh Orange Juice", "Squeezed this morning", "Drinks", 1000, 20, "drink", "#F97316"],
    ],
  },
  {
    phone: "+2348010000005",
    owner: "Chidinma",
    slug: "dodo-republic",
    name: "Dodo Republic",
    tagline: "Everything plantain. Yes, everything.",
    cuisine: "Plantain bowls",
    area: "Old Garage",
    address: "Old Garage roundabout, shop 7",
    color: "#D97706",
    heroModel: "plantain",
    prep: 15,
    fee: 500,
    rating: 4.6,
    items: [
      ["Dodo & Egg Sauce", "Fried plantain with tomato egg sauce", "Bowls", 2000, 25, "plantain", "#F59E0B"],
      ["Dodo Gizzard", "Gizdodo — peppered gizzard and plantain", "Bowls", 3000, 18, "plantain", "#B45309"],
      ["Boli & Fish", "Roasted plantain with grilled fish and pepper sauce", "Bowls", 3500, 10, "plantain", "#A16207"],
      ["Plantain Chips", "Crunchy, lightly salted", "Snacks", 500, 60, "plantain", "#FACC15"],
      ["Tiger Nut Drink", "Kunu aya, no added sugar", "Drinks", 900, 20, "drink", "#D6D3D1"],
    ],
  },
];

export async function seed(db: DB) {
  const { users, vendors, menuItems, riders, orders, orderItems } = schema;

  await db.insert(users).values({ phone: DEMO.admin, name: "Oya Admin", role: "admin" }).onConflictDoNothing();
  const [customer] = await db
    .insert(users)
    .values({ phone: DEMO.customer, name: "Ada Customer", role: "customer" })
    .onConflictDoNothing()
    .returning();

  const riderRows = [];
  const riderNames = ["Kunle", "Emeka", "Sani"];
  for (const [i, phone] of DEMO.riders.entries()) {
    const [u] = await db.insert(users).values({ phone, name: riderNames[i], role: "rider" }).returning();
    const [r] = await db
      .insert(riders)
      .values({ userId: u!.id, vehicle: i === 2 ? "Bicycle" : "Okada" })
      .returning();
    riderRows.push(r!);
  }

  for (const v of VENDORS) {
    const [owner] = await db.insert(users).values({ phone: v.phone, name: v.owner, role: "vendor" }).returning();
    const [vendor] = await db
      .insert(vendors)
      .values({
        ownerUserId: owner!.id,
        slug: v.slug,
        name: v.name,
        tagline: v.tagline,
        cuisine: v.cuisine,
        area: v.area,
        address: v.address,
        color: v.color,
        heroModel: v.heroModel,
        prepMinutes: v.prep,
        deliveryFee: v.fee,
        rating: v.rating,
        ratingCount: 40 + Math.floor(Math.random() * 200),
        isOpen: true,
        status: "approved",
      })
      .returning();
    const items = await db
      .insert(menuItems)
      .values(
        v.items.map(([name, description, category, price, quantity, model, color]) => ({
          vendorId: vendor!.id,
          name,
          description,
          category,
          price,
          quantity,
          model,
          color,
        })),
      )
      .returning();

    // A week of delivered history so dashboards have something to show.
    if (customer) {
      for (let d = 0; d < 7; d++) {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) {
          const item = items[Math.floor(Math.random() * items.length)]!;
          const qty = 1 + Math.floor(Math.random() * 2);
          const at = new Date(Date.now() - d * 86_400_000 - k * 3_600_000);
          const [o] = await db
            .insert(orders)
            .values({
              code: "OYA-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
              customerId: customer.id,
              vendorId: vendor!.id,
              riderId: riderRows[k % riderRows.length]!.id,
              status: "delivered",
              subtotal: item.price * qty,
              deliveryFee: v.fee,
              total: item.price * qty + v.fee,
              paymentMethod: "cash",
              paymentStatus: "paid",
              cashCollected: item.price * qty + v.fee,
              deliveryAddress: "14 Church Street, Oke-Ado",
              timeline: { placed: at.toISOString(), delivered: at.toISOString() },
              createdAt: at,
              updatedAt: at,
            })
            .returning();
          await db
            .insert(orderItems)
            .values({ orderId: o!.id, menuItemId: item.id, name: item.name, quantity: qty, unitPrice: item.price });
        }
      }
    }
  }
}

export async function seedIfEmpty(db: DB) {
  const [{ n }] = (await db.select({ n: count() }).from(schema.users)) as [{ n: number }];
  if (n === 0) {
    await seed(db);
    console.log("🌱 Seeded demo kitchens, riders and an admin.");
  }
}
