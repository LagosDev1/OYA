"use client";
import { useState } from "react";
import { STATUS_LABEL, ORDER_STATUSES, isActive, naira, type OrderDTO, type VendorDTO } from "@oya/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useSocketEvent } from "@/lib/socket";
import { Shell } from "./Shell";
import { Stat } from "./vendor/VendorApp";
import { toast } from "./Toast";

export function AdminApp() {
  return (
    <Shell role="admin" label="admin" demo={[{ label: "Oya Admin", phone: "08000000001" }]}>
      <Admin />
    </Shell>
  );
}

function Admin() {
  const stats = useApi<{ ordersToday: number; revenueToday: number; activeOrders: number; ridersOnline: number; topVendors: { name: string; n: number; revenue: number }[] }>(
    "/admin/stats",
    "admin",
  );
  const [filter, setFilter] = useState("");
  const orders = useApi<OrderDTO[]>(`/admin/orders${filter ? `?status=${filter}` : ""}`, "admin");
  const vendors = useApi<VendorDTO[]>("/admin/vendors", "admin");
  useSocketEvent("admin", "order:updated", (o) => {
    orders.setData((l) => (l?.some((x) => x.id === o.id) ? l.map((x) => (x.id === o.id ? o : x)) : [o, ...(l ?? [])]));
    stats.reload();
  });

  const act = async (path: string, body: unknown = {}) => {
    try {
      await api(path, { role: "admin", body });
      orders.reload();
      stats.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-6">
      <div>
        <p className="text-sm text-stone-500">Overview</p>
        <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">Today on Oya</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Orders today" value={String(stats.data?.ordersToday ?? "–")} />
        <Stat label="Delivered revenue today" value={naira(stats.data?.revenueToday ?? 0)} />
        <Stat label="Active orders" value={String(stats.data?.activeOrders ?? "–")} />
        <Stat label="Riders online" value={String(stats.data?.ridersOnline ?? "–")} />
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 p-5">
          <h2 className="text-2xl font-bold tracking-tight text-ink">Orders</h2>
          <select className="input !w-auto !py-2" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream/60 text-xs uppercase tracking-wider text-stone-500">
              <tr>
                {["Code", "Kitchen", "Customer", "Rider", "Total", "Status", ""].map((h) => (
                  <th key={h} className="px-5 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(orders.data ?? []).map((o) => (
                <tr key={o.id} className="border-t border-black/5 transition-colors hover:bg-cream/40">
                  <td className="px-5 py-3 font-semibold">{o.code}</td>
                  <td className="px-5 py-3">{o.vendorName}</td>
                  <td className="px-5 py-3">{o.customerPhone}</td>
                  <td className="px-5 py-3">{o.riderName ?? "—"}</td>
                  <td className="px-5 py-3">{naira(o.total)}</td>
                  <td className="px-5 py-3">
                    <span className={`chip ${isActive(o.status) ? "bg-[#FF9F0A]/15 text-amber-700" : o.status === "cancelled" ? "bg-red-50 text-red-700" : "bg-[#34C759]/15 text-green-700"}`}>
                      {STATUS_LABEL[o.status]}
                    </span>
                  </td>
                  <td className="space-x-2 whitespace-nowrap px-5 py-3 text-right">
                    {o.status === "rider_assigned" && (
                      <button className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink" onClick={() => act(`/admin/orders/${o.id}/unassign`)}>
                        Reassign
                      </button>
                    )}
                    {isActive(o.status) && (
                      <button className="text-xs font-semibold text-red-700 underline" onClick={() => confirm("Cancel this order?") && act(`/admin/orders/${o.id}/cancel`)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-2xl font-bold tracking-tight text-ink">Kitchens</h2>
          <ul className="mt-3 divide-y divide-black/5">
            {(vendors.data ?? []).map((v) => (
              <li key={v.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-semibold">{v.name}</p>
                  <p className="text-xs text-stone-500">
                    {v.area} · {v.isOpen ? "open" : "closed"} · {v.status}
                  </p>
                </div>
                <button
                  className={`chip ${v.status === "approved" ? "bg-red-50 text-red-700" : "bg-green-100 text-green-800"}`}
                  onClick={async () => {
                    await api(`/admin/vendors/${v.id}/status`, { role: "admin", method: "PATCH", body: { status: v.status === "approved" ? "suspended" : "approved" } }).catch((e) =>
                      toast.error(e.message),
                    );
                    vendors.reload();
                  }}
                >
                  {v.status === "approved" ? "Suspend" : "Approve"}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="text-2xl font-bold tracking-tight text-ink">Top kitchens</h2>
          <ul className="mt-3 space-y-3">
            {(stats.data?.topVendors ?? []).map((v, i) => (
              <li key={v.name} className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-full bg-ink font-bold text-white">{i + 1}</span>
                <span className="flex-1 font-medium">{v.name}</span>
                <span className="text-sm text-stone-500">{v.n} orders</span>
                <span className="font-bold text-ink">{naira(v.revenue)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
