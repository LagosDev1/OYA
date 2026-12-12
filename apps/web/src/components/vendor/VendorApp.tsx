"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { STATUS_LABEL, nextStatusFor, naira, FOOD_MODELS, type MenuItemDTO, type OrderDTO, type VendorDTO, type FoodModel } from "@oya/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useSocketEvent } from "@/lib/socket";
import { Shell, Switch, chime } from "../Shell";
import { Modal } from "../Modal";
import { DishImage, BACKDROP } from "@/components/DishImage";
import { Food3D } from "../Food3D";
import { toast } from "../Toast";
import { uploadFoodPhoto } from "@/lib/upload";

const DEMO = [
  { label: "Mama Tunde's", phone: "08010000001" },
  { label: "Iya Basira", phone: "08010000002" },
  { label: "Mallam Musa", phone: "08010000003" },
  { label: "Crunchy Corner", phone: "08010000004" },
  { label: "Dodo Republic", phone: "08010000005" },
];

export function VendorApp() {
  return (
    <Shell role="vendor" label="kitchen" demo={DEMO} right={<OpenToggle />}>
      <Dashboard />
    </Shell>
  );
}

function OpenToggle() {
  const { data, setData } = useApi<{ vendor: VendorDTO }>("/vendor/me", "vendor");
  if (!data) return null;
  return (
    <Switch
      on={data.vendor.isOpen}
      labels={["Closed", "Open"]}
      onChange={async (isOpen) => {
        try {
          const vendor = await api<VendorDTO>("/vendor/open-status", { role: "vendor", method: "PATCH", body: { isOpen } });
          setData({ ...data, vendor });
          toast.ok(isOpen ? "You're open. Orders can come in." : "You're closed. Customers can't order.");
        } catch (e) {
          toast.error((e as Error).message);
        }
      }}
    />
  );
}

function Dashboard() {
  const [tab, setTab] = useState<"orders" | "menu" | "earnings">("orders");
  const me = useApi<{ vendor: VendorDTO; menu: MenuItemDTO[] }>("/vendor/me", "vendor");
  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">Welcome back</p>
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">{me.data?.vendor.name ?? "…"}</h1>
        </div>
        <div className="flex rounded-full bg-white p-1 shadow-sm">
          {(["orders", "menu", "earnings"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`relative rounded-full px-5 py-2 text-sm font-semibold capitalize ${tab === t ? "text-white" : "text-stone-500 hover:text-ink"}`}>
              {tab === t && <motion.span layoutId="vtab" className="absolute inset-0 rounded-full bg-ink" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-6">
        {tab === "orders" && <OrdersBoard />}
        {tab === "menu" && <MenuManager initial={me.data?.menu ?? null} reload={me.reload} />}
        {tab === "earnings" && <Earnings />}
      </div>
    </main>
  );
}

const COLUMNS = [
  { key: "new", title: "New orders", statuses: ["placed"], tone: "bg-[#FF9F0A]" },
  { key: "kitchen", title: "In the kitchen", statuses: ["accepted", "preparing"], tone: "bg-[#0A84FF]" },
  { key: "out", title: "Waiting / with rider", statuses: ["ready_for_pickup", "rider_assigned", "picked_up"], tone: "bg-[#34C759]" },
] as const;

function OrdersBoard() {
  const { data, setData, loading } = useApi<OrderDTO[]>("/vendor/orders", "vendor");
  const upsert = (o: OrderDTO) =>
    setData((list) => {
      const l = list ?? [];
      const active = o.status !== "delivered" && o.status !== "cancelled";
      const without = l.filter((x) => x.id !== o.id);
      return active ? [o, ...without] : without;
    });
  useSocketEvent("vendor", "order:new", (o) => {
    chime();
    toast.info(`New order ${o.code} — ${naira(o.subtotal)}`);
    upsert(o);
  });
  useSocketEvent("vendor", "order:updated", upsert);

  const move = async (o: OrderDTO, status: string, reason?: string) => {
    try {
      upsert(await api<OrderDTO>(`/orders/${o.id}/status`, { role: "vendor", method: "PATCH", body: { status, reason } }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (loading) return <div className="h-96 animate-pulse rounded-3xl bg-white" />;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {COLUMNS.map((c) => {
        const list = (data ?? []).filter((o) => (c.statuses as readonly string[]).includes(o.status));
        return (
          <section key={c.key} className="rounded-[2rem] bg-sand/60 p-4">
            <h2 className="mb-3 flex items-center gap-2 px-1 text-lg font-bold tracking-tight text-ink">
              <span className={`size-2.5 rounded-full ${c.tone}`} /> {c.title}
              <span className="ml-auto grid min-w-7 place-items-center rounded-full bg-white px-2 py-0.5 text-sm font-semibold shadow-sm">{list.length}</span>
            </h2>
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {list.map((o) => {
                  const next = nextStatusFor("vendor", o.status);
                  return (
                    <motion.article
                      key={o.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9, y: -20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className={`rounded-[1.5rem] bg-white p-5 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.3)] ${o.status === "placed" ? "ring-2 ring-ink" : ""}`}
                    >
                      <div className="flex justify-between">
                        <p className="font-bold">{o.code}</p>
                        <Since iso={o.createdAt} />
                      </div>
                      <ul className="mt-2 space-y-0.5 text-sm">
                        {o.items.map((l) => (
                          <li key={l.menuItemId}>
                            <b>{l.quantity}×</b> {l.name}
                          </li>
                        ))}
                      </ul>
                      {o.note && <p className="mt-2 rounded-xl bg-sand px-3 py-1.5 text-xs text-stone-600">📝 {o.note}</p>}
                      <p className="mt-2 text-xs text-stone-500">
                        {naira(o.subtotal)} · {o.paymentMethod === "cash" ? "Cash" : "Paid online"} · {STATUS_LABEL[o.status]}
                        {o.riderName ? ` · Rider: ${o.riderName}` : ""}
                      </p>
                      <div className="mt-3 flex gap-2">
                        {o.status === "placed" && (
                          <button className="btn-ghost flex-1 !py-2 !text-red-700" onClick={() => move(o, "cancelled", "The kitchen couldn't take this order")}>
                            Reject
                          </button>
                        )}
                        {next && (
                          <button className="btn-primary flex-1 !py-2" onClick={() => move(o, next)}>
                            {next === "accepted" ? "Accept" : next === "preparing" ? "Start cooking" : "Ready for pickup"}
                          </button>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
              {!list.length && <p className="py-8 text-center text-sm text-stone-400">Nothing here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Since({ iso }: { iso: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  return <span className={`text-xs font-semibold ${m >= 4 ? "text-red-600" : "text-stone-500"}`}>{m < 1 ? "just now" : `${m} min ago`}</span>;
}

function MenuManager({ initial, reload }: { initial: MenuItemDTO[] | null; reload: () => void }) {
  const [items, setItems] = useState<MenuItemDTO[]>(initial ?? []);
  const [editing, setEditing] = useState<Partial<MenuItemDTO> | null>(null);
  useEffect(() => setItems(initial ?? []), [initial]);
  useSocketEvent("vendor", "menu:updated", (m) => setItems((l) => l.map((x) => (x.id === m.id ? m : x))));

  const patch = async (id: string, body: Partial<MenuItemDTO>) => {
    setItems((l) => l.map((x) => (x.id === id ? { ...x, ...body, isAvailable: (body.isAvailable ?? x.isAvailable) && (body.quantity ?? x.quantity) > 0 } : x)));
    try {
      const m = await api<MenuItemDTO>(`/vendor/menu-items/${id}`, { role: "vendor", method: "PATCH", body });
      setItems((l) => l.map((x) => (x.id === id ? m : x)));
    } catch (e) {
      toast.error((e as Error).message);
      reload();
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-stone-600">Update prices and how many portions you have left. Customers see changes instantly.</p>
        <button className="btn-accent" onClick={() => setEditing({ model: "rice", color: "#D9480F", category: "Mains", quantity: 20, isAvailable: true })}>
          + Add item
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((m) => (
          <motion.div layout key={m.id} className={`card flex gap-4 p-4 ${!m.isAvailable ? "opacity-60" : ""}`}>
            <button onClick={() => setEditing(m)} className="group relative size-24 shrink-0 rounded-2xl bg-white">
              {m.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.photoUrl} alt="" className="absolute inset-0 h-full w-full rounded-2xl object-cover" />
              ) : (
                <DishImage kind={m.model} color={m.color} className="absolute inset-1 transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate font-semibold">{m.name}</p>
                <button className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink shadow-sm" onClick={() => setEditing(m)}>
                  Edit
                </button>
              </div>
              <p className="text-lg font-bold text-ink">{naira(m.price)}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-sm">
                  <button className="grid size-7 place-items-center rounded-full bg-sand font-bold" onClick={() => patch(m.id, { quantity: Math.max(0, m.quantity - 1) })}>
                    −
                  </button>
                  <input
                    className="w-10 bg-transparent text-center text-sm font-bold outline-none"
                    value={m.quantity}
                    inputMode="numeric"
                    onChange={(e) => setItems((l) => l.map((x) => (x.id === m.id ? { ...x, quantity: Number(e.target.value.replace(/\D/g, "")) || 0 } : x)))}
                    onBlur={(e) => patch(m.id, { quantity: Number(e.target.value) || 0 })}
                  />
                  <button className="grid size-7 place-items-center rounded-full bg-ink font-bold text-white" onClick={() => patch(m.id, { quantity: m.quantity + 1 })}>
                    +
                  </button>
                </div>
                <button
                  onClick={() => patch(m.id, { isAvailable: !m.isAvailable })}
                  className={`chip ${m.isAvailable ? "bg-[#34C759]/15 text-green-700" : "bg-stone-200 text-stone-500"}`}
                >
                  {m.isAvailable ? "Available" : m.quantity === 0 ? "Sold out" : "Hidden"}
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      <ItemEditor
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={(m, isNew) => {
          setItems((l) => (isNew ? [...l, m] : l.map((x) => (x.id === m.id ? m : x))));
          setEditing(null);
        }}
        onDeleted={(id) => {
          setItems((l) => l.filter((x) => x.id !== id));
          setEditing(null);
          reload();
        }}
      />
    </div>
  );
}

const SWATCHES = ["#D9480F", "#CA8A04", "#4D7C0F", "#92400E", "#B91C1C", "#F59E0B", "#7C2D12", "#F5F5F4"];

function ItemEditor({
  item,
  onClose,
  onSaved,
  onDeleted,
}: {
  item: Partial<MenuItemDTO> | null;
  onClose: () => void;
  onSaved: (m: MenuItemDTO, isNew: boolean) => void;
  onDeleted: (id: string) => void;
}) {
  const [f, setF] = useState<Partial<MenuItemDTO>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      set("photoUrl", await uploadFoodPhoto(file));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  };
  useEffect(() => setF(item ?? {}), [item]);
  const set = (k: keyof MenuItemDTO, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const isNew = !item?.id;

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        name: f.name,
        description: f.description ?? "",
        category: f.category ?? "Mains",
        price: Number(f.price),
        quantity: Number(f.quantity ?? 0),
        isAvailable: f.isAvailable ?? true,
        model: f.model,
        color: f.color,
        photoUrl: f.photoUrl ?? null,
      };
      const m = isNew
        ? await api<MenuItemDTO>("/vendor/menu-items", { role: "vendor", body })
        : await api<MenuItemDTO>(`/vendor/menu-items/${item!.id}`, { role: "vendor", method: "PATCH", body });
      toast.ok(isNew ? "Item added" : "Saved");
      onSaved(m, isNew);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!item} onClose={onClose}>
      <div className="grid sm:grid-cols-2">
        <div className="relative min-h-72 overflow-hidden transition-colors duration-500" style={{ background: BACKDROP[(f.model as FoodModel) ?? "rice"] }}>
          {f.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <motion.img key={f.photoUrl} src={f.photoUrl} alt="" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            f.model && <Food3D kind={f.model as FoodModel} color={f.color ?? "#D9480F"} interactive className="absolute inset-0" />
          )}
          {uploading && (
            <div className="absolute inset-0 grid place-items-center bg-black/30 backdrop-blur-sm">
              <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }} className="size-10 rounded-full border-4 border-white/30 border-t-white" />
            </div>
          )}
          <div className="absolute inset-x-3 bottom-3 flex gap-2">
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-white/90 px-4 py-2.5 text-sm font-semibold text-ink shadow backdrop-blur transition hover:bg-white">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              {f.photoUrl ? "Change photo" : "Add a photo"}
              <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => (void pick(e.target.files?.[0]), (e.target.value = ""))} />
            </label>
            {f.photoUrl && (
              <button onClick={() => set("photoUrl", null)} className="rounded-full bg-black/50 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur">
                Remove
              </button>
            )}
          </div>
        </div>
        <div className="space-y-3 p-6">
          <h2 className="text-2xl font-bold tracking-tight text-ink">{isNew ? "New menu item" : "Edit item"}</h2>
          <input className="input" placeholder="Name, e.g. Jollof + Chicken" value={f.name ?? ""} onChange={(e) => set("name", e.target.value)} />
          <textarea className="input" placeholder="Short description" value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs text-stone-500">
              Price (₦)
              <input className="input mt-1" inputMode="numeric" value={f.price ?? ""} onChange={(e) => set("price", e.target.value.replace(/\D/g, ""))} />
            </label>
            <label className="text-xs text-stone-500">
              Portions left
              <input className="input mt-1" inputMode="numeric" value={f.quantity ?? ""} onChange={(e) => set("quantity", e.target.value.replace(/\D/g, ""))} />
            </label>
            <label className="text-xs text-stone-500">
              Category
              <input className="input mt-1" value={f.category ?? ""} onChange={(e) => set("category", e.target.value)} />
            </label>
          </div>
          <div>
            <p className="text-xs text-stone-500">3D look {f.photoUrl ? "(used for the little icons)" : "(shown until you add a photo)"}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {FOOD_MODELS.map((m) => (
                <button key={m} onClick={() => set("model", m)} className={`chip capitalize ${f.model === m ? "bg-ink text-white" : "bg-sand text-ink"}`}>
                  {m}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  onClick={() => set("color", c)}
                  className={`size-7 rounded-full ring-2 ring-offset-2 ${f.color === c ? "ring-forest" : "ring-transparent"}`}
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            {!isNew && (
              <button
                className="btn-ghost !text-red-700"
                onClick={async () => {
                  if (!confirm("Remove this item from your menu?")) return;
                  await api(`/vendor/menu-items/${item!.id}`, { role: "vendor", method: "DELETE" }).catch((e) => toast.error(e.message));
                  onDeleted(item!.id!);
                }}
              >
                Remove
              </button>
            )}
            <button className="btn-primary flex-1" disabled={busy || !f.name || !f.price} onClick={save}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Earnings() {
  const { data } = useApi<{ today: number; todayOrders: number; week: number; weekOrders: number; days: { day: string; total: number }[]; commissionRate: number }>(
    "/vendor/earnings",
    "vendor",
  );
  if (!data) return <div className="h-64 animate-pulse rounded-3xl bg-white" />;
  const max = Math.max(...data.days.map((d) => d.total), 1);
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Stat label="Today" value={naira(data.today)} sub={`${data.todayOrders} orders`} />
      <Stat label="Last 7 days" value={naira(data.week)} sub={`${data.weekOrders} orders`} />
      <Stat label="Your payout (after 10% fee)" value={naira(data.week * (1 - data.commissionRate))} sub="Paid weekly to your bank" />
      <div className="card p-6 lg:col-span-3">
        <h3 className="text-lg font-bold tracking-tight text-ink">Sales this week</h3>
        <div className="mt-6 flex h-52 items-end gap-3">
          {data.days.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-xs text-stone-500">{d.total ? `₦${Math.round(d.total / 1000)}k` : ""}</span>
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${(d.total / max) * 100}%` }}
                transition={{ delay: i * 0.06, type: "spring", stiffness: 120 }}
                className="w-full rounded-xl bg-ink"
                style={{ minHeight: 4 }}
              />
              <span className="text-xs font-semibold text-stone-600">{d.day}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
    <p className="text-sm text-stone-500">{label}</p>
    <p className="mt-1 text-4xl font-bold tracking-tight text-ink">{value}</p>
    {sub && <p className="mt-1 text-sm text-stone-500">{sub}</p>}
  </motion.div>
);
