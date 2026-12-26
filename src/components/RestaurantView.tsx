import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency } from '../shared/domain.ts';
import type { OrderStatus, OrderType, TableStatus } from '../shared/types.ts';
import {
  ConfirmModal,
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function RestaurantView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'orders' | 'tables' | 'menu'>('orders');
  const [orderOpen, setOrderOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<any | null>(null);
  const [deleteDish, setDeleteDish] = useState<any | null>(null);
  const [draftItem, setDraftItem] = useState({ menuItemId: 0, quantity: 1 });
  const [orderCart, setOrderCart] = useState<Array<{ menuItemId: number; quantity: number }>>([]);
  const [orderForm, setOrderForm] = useState({
    orderType: 'ROOM_SERVICE' as OrderType,
    tableId: '',
    bookingId: '',
    chargeToRoom: true,
    notes: '',
  });
  const [menuForm, setMenuForm] = useState({
    categoryId: 1,
    name: '',
    description: '',
    price: 950,
    isVeg: true,
    prepTimeMins: 18,
    isAvailable: true,
  });

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/restaurant');
      setData(res);
      if (res.menu?.[0]) {
        setDraftItem((d) => ({ ...d, menuItemId: d.menuItemId || res.menu[0].id }));
      }
      if (res.activeBookings?.[0]) {
        setOrderForm((f) => ({ ...f, bookingId: f.bookingId || String(res.activeBookings[0].id) }));
      }
      if (res.categories?.[0]) {
        setMenuForm((f) => ({ ...f, categoryId: f.categoryId || res.categories[0].id }));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load restaurant data.');
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleOrderStatus = async (id: number, status: OrderStatus) => {
    try {
      await api.put(`/api/restaurant/orders/${id}/status`, { status });
      onNotify('success', `Order updated to ${status}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update order.');
    }
  };

  const handleTableStatus = async (id: number, status: TableStatus) => {
    try {
      await api.put(`/api/restaurant/tables/${id}`, { status });
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update table.');
    }
  };

  const addToCart = () => {
    if (!draftItem.menuItemId) return;
    setOrderCart((prev) => {
      const idx = prev.findIndex((x) => x.menuItemId === draftItem.menuItemId);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + draftItem.quantity } : x));
      }
      return [...prev, { ...draftItem }];
    });
    setDraftItem((d) => ({ ...d, quantity: 1 }));
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = orderCart.length > 0 ? orderCart : [{ menuItemId: draftItem.menuItemId, quantity: draftItem.quantity }];
    if (!items[0]?.menuItemId) {
      onNotify('error', 'Select at least one dish.');
      return;
    }
    try {
      const res = await api.post('/api/restaurant/orders', {
        orderType: orderForm.orderType,
        tableId: orderForm.orderType === 'DINE_IN' && orderForm.tableId ? Number(orderForm.tableId) : null,
        bookingId: orderForm.bookingId ? Number(orderForm.bookingId) : null,
        chargeToRoom: orderForm.orderType !== 'TAKEAWAY' && orderForm.chargeToRoom && !!orderForm.bookingId,
        notes: orderForm.notes,
        items,
      });
      onNotify('success', `Order ${res.order.orderCode} created${res.order.chargedToRoom ? ' and posted to room folio.' : '.'}`);
      setOrderOpen(false);
      setOrderCart([]);
      setOrderForm((f) => ({ ...f, notes: '' }));
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not create order.');
    }
  };

  const openAddDish = () => {
    setEditingDish(null);
    setMenuForm({ categoryId: data?.categories?.[0]?.id ?? 1, name: '', description: '', price: 950, isVeg: true, prepTimeMins: 18, isAvailable: true });
    setMenuOpen(true);
  };

  const openEditDish = (m: any) => {
    setEditingDish(m);
    setMenuForm({
      categoryId: m.categoryId,
      name: m.name,
      description: m.description || '',
      price: m.price,
      isVeg: m.isVeg,
      prepTimeMins: m.prepTimeMins,
      isAvailable: m.isAvailable,
    });
    setMenuOpen(true);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDish) {
        await api.put(`/api/restaurant/menu/${editingDish.id}`, {
          name: menuForm.name,
          price: menuForm.price,
          description: menuForm.description,
          isAvailable: menuForm.isAvailable,
        });
        onNotify('success', `Updated ${menuForm.name}.`);
      } else {
        await api.post('/api/restaurant/menu', menuForm);
        onNotify('success', `Added ${menuForm.name} to menu.`);
      }
      setMenuOpen(false);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save menu item.');
    }
  };

  const handleToggleDish = async (m: any) => {
    try {
      await api.put(`/api/restaurant/menu/${m.id}`, { isAvailable: !m.isAvailable });
      onNotify('info', `${m.name} marked ${!m.isAvailable ? 'available' : 'unavailable'}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update availability.');
    }
  };

  const handleDeleteDish = async (m: any) => {
    try {
      await api.del(`/api/restaurant/menu/${m.id}`);
      onNotify('info', `Removed ${m.name} from menu.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not delete dish.');
    }
  };

  if (!data) {
    return (
      <div>
        <SectionHeader title="Restaurant & Room Service" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Restaurant & Room Service"
        subtitle="Manage dining tables, kitchen order status, menus, and direct room-folio billing."
        action={
          <>
            <button type="button" onClick={openAddDish} className={btnSecondary}>
              <Plus className="w-4 h-4" />
              Add Dish
            </button>
            <button type="button" onClick={() => { setOrderCart([]); setOrderOpen(true); }} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              New Order
            </button>
          </>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg w-fit">
        {(['orders', 'tables', 'menu'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === k ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            {k === 'orders' ? `Orders (${data.orders.length})` : k === 'tables' ? `Tables (${data.tables.length})` : `Menu (${data.menu.length})`}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.orders.map((o: any) => (
            <div key={o.id} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-semibold text-white">{o.orderCode}</p>
                  <p className="text-xs text-slate-400">
                    {o.orderType.replace('_', ' ')}
                    {o.roomNumber ? ` · Room ${o.roomNumber}` : ''}
                    {o.tableNumber ? ` · Table ${o.tableNumber}` : ''}
                    {o.chargedToRoom ? ' · Posted to Folio' : ''}
                  </p>
                </div>
                <StatusLabel value={o.status} />
              </div>
              <div className="space-y-1 text-xs text-slate-300 border-y border-slate-800/70 py-2.5">
                {o.items.map((it: any) => (
                  <div key={it.id} className="flex justify-between">
                    <span>{it.quantity}× {it.itemName}</span>
                    <span className="font-mono tabular-nums text-slate-400">{formatCurrency(it.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-white tabular-nums">{formatCurrency(o.totalAmount)}</span>
                <select
                  aria-label={`Order status for ${o.orderCode}`}
                  value={o.status}
                  onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                  className="bg-[#0A101F] border border-slate-700 rounded-md px-2.5 py-1 text-xs text-slate-200"
                >
                  {['PLACED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'tables' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {data.tables.map((t: any) => (
            <div key={t.id} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-mono text-base font-semibold text-white">{t.tableNumber}</p>
                <StatusLabel value={t.status} />
              </div>
              <p className="text-xs text-slate-400">{t.location} · {t.capacity} seats</p>
              <select
                aria-label={`Table status for ${t.tableNumber}`}
                value={t.status}
                onChange={(e) => handleTableStatus(t.id, e.target.value as TableStatus)}
                className="w-full bg-[#0A101F] border border-slate-700 rounded-md px-2 py-1 text-xs text-slate-200"
              >
                {['AVAILABLE', 'OCCUPIED', 'RESERVED'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === 'menu' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Dish</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-left px-4 py-3 font-medium">Type</th>
                <th className="text-left px-4 py-3 font-medium">Availability</th>
                <th className="text-right px-4 py-3 font-medium">Prep</th>
                <th className="text-right px-4 py-3 font-medium">Price</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.menu.map((m: any) => (
                <tr key={m.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <p className="text-xs font-medium text-white">{m.name}</p>
                    <p className="text-[11px] text-slate-500">{m.description}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{m.categoryName}</td>
                  <td className="px-4 py-3 text-xs text-slate-300 whitespace-nowrap">{m.isVeg ? 'Vegetarian' : 'Non-Veg'}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleDish(m)}
                      className={`text-xs font-medium cursor-pointer underline-offset-2 hover:underline ${m.isAvailable ? 'text-emerald-400' : 'text-red-400'}`}
                    >
                      {m.isAvailable ? 'Available' : 'Sold Out'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-400 whitespace-nowrap">{m.prepTimeMins}m</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white whitespace-nowrap">{formatCurrency(m.price)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditDish(m)}
                        className={`${btnSecondary} py-1 px-2 text-xs`}
                        aria-label={`Edit dish ${m.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteDish(m)}
                        className={btnDanger}
                        aria-label={`Delete dish ${m.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={orderOpen} title="Create Restaurant Order" onClose={() => setOrderOpen(false)}>
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ord-type" className={labelClass}>Order Type</label>
              <select id="ord-type" className={inputClass} value={orderForm.orderType} onChange={(e) => setOrderForm({ ...orderForm, orderType: e.target.value as OrderType })}>
                <option value="ROOM_SERVICE">Room Service</option>
                <option value="DINE_IN">Dine-In</option>
                <option value="TAKEAWAY">Takeaway</option>
              </select>
            </div>
            {orderForm.orderType === 'DINE_IN' && (
              <div>
                <label htmlFor="ord-tbl" className={labelClass}>Table</label>
                <select id="ord-tbl" className={inputClass} value={orderForm.tableId} onChange={(e) => setOrderForm({ ...orderForm, tableId: e.target.value })}>
                  <option value="">Select Table</option>
                  {data.tables.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.tableNumber} ({t.status})</option>
                  ))}
                </select>
              </div>
            )}
            {orderForm.orderType !== 'TAKEAWAY' && (
              <div className={orderForm.orderType === 'DINE_IN' ? 'col-span-2' : ''}>
                <label htmlFor="ord-bk" className={labelClass}>Link to In-House Room (optional for Dine-In)</label>
                <select id="ord-bk" className={inputClass} value={orderForm.bookingId} onChange={(e) => setOrderForm({ ...orderForm, bookingId: e.target.value })}>
                  <option value="">No Room Folio</option>
                  {data.activeBookings.map((b: any) => (
                    <option key={b.id} value={b.id}>Rm {b.roomNumber} · {b.customerName}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-7">
              <label htmlFor="ord-item" className={labelClass}>Dish</label>
              <select id="ord-item" className={inputClass} value={draftItem.menuItemId} onChange={(e) => setDraftItem({ ...draftItem, menuItemId: Number(e.target.value) })}>
                {data.menu.filter((m: any) => m.isAvailable).map((m: any) => (
                  <option key={m.id} value={m.id}>{m.name} — {formatCurrency(m.price)}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label htmlFor="ord-qty" className={labelClass}>Qty</label>
              <input id="ord-qty" type="number" min={1} max={20} className={inputClass} value={draftItem.quantity} onChange={(e) => setDraftItem({ ...draftItem, quantity: Number(e.target.value) })} />
            </div>
            <div className="col-span-3">
              <button type="button" onClick={addToCart} className={`${btnSecondary} w-full h-[38px] text-xs`}>
                Add Item
              </button>
            </div>
          </div>
          {orderCart.length > 0 && (() => {
            const sub = orderCart.reduce((acc, ci) => {
              const dish = data.menu.find((m: any) => m.id === ci.menuItemId);
              return acc + (dish ? dish.price * ci.quantity : 0);
            }, 0);
            const gst = Math.round(sub * 0.18);
            return (
              <div className="rounded-xl border border-slate-800 bg-[#0A101F] p-3 space-y-2 text-xs">
                {orderCart.map((ci) => {
                  const dish = data.menu.find((m: any) => m.id === ci.menuItemId);
                  return (
                    <div key={ci.menuItemId} className="flex items-center justify-between gap-2">
                      <span className="text-slate-200">{ci.quantity}× {dish?.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-slate-300">{formatCurrency((dish?.price || 0) * ci.quantity)}</span>
                        <button
                          type="button"
                          onClick={() => setOrderCart((prev) => prev.filter((x) => x.menuItemId !== ci.menuItemId))}
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                          aria-label={`Remove ${dish?.name}`}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t border-slate-800 flex justify-between font-mono text-white">
                  <span>Total incl. 18% GST</span>
                  <span>{formatCurrency(sub + gst)}</span>
                </div>
              </div>
            );
          })()}
          {orderForm.orderType !== 'TAKEAWAY' && orderForm.bookingId && (
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={orderForm.chargeToRoom} onChange={(e) => setOrderForm({ ...orderForm, chargeToRoom: e.target.checked })} />
              Post charge directly to guest's hotel invoice folio
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOrderOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Send to Kitchen</button>
          </div>
        </form>
      </Modal>

      <Modal open={menuOpen} title={editingDish ? `Edit Dish — ${editingDish.name}` : 'Add Menu Dish'} onClose={() => setMenuOpen(false)}>
        <form onSubmit={handleSaveMenu} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mn-cat" className={labelClass}>Category</label>
              <select id="mn-cat" disabled={!!editingDish} className={`${inputClass} disabled:opacity-60`} value={menuForm.categoryId} onChange={(e) => setMenuForm({ ...menuForm, categoryId: Number(e.target.value) })}>
                {data.categories.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mn-price" className={labelClass}>Price (INR)</label>
              <input id="mn-price" type="number" min={50} required className={inputClass} value={menuForm.price} onChange={(e) => setMenuForm({ ...menuForm, price: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label htmlFor="mn-name" className={labelClass}>Dish Name</label>
            <input id="mn-name" required className={inputClass} value={menuForm.name} onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="mn-desc" className={labelClass}>Description</label>
            <textarea id="mn-desc" rows={2} className={inputClass} value={menuForm.description} onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })} />
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={menuForm.isVeg} onChange={(e) => setMenuForm({ ...menuForm, isVeg: e.target.checked })} />
              Vegetarian dish
            </label>
            {editingDish && (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={menuForm.isAvailable} onChange={(e) => setMenuForm({ ...menuForm, isAvailable: e.target.checked })} />
                Available
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMenuOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editingDish ? 'Save Changes' : 'Save Dish'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteDish}
        title={deleteDish ? `Remove "${deleteDish.name}"?` : ''}
        message="This dish will be removed from the restaurant menu and public dining showcase."
        confirmLabel="Remove Dish"
        onConfirm={async () => {
          if (deleteDish) await handleDeleteDish(deleteDish);
        }}
        onClose={() => setDeleteDish(null)}
      />
    </div>
  );
}
