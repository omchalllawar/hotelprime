import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDownUp, Plus } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency } from '../shared/domain.ts';
import {
  LoadingRows,
  Modal,
  SectionHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function InventoryView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'stock' | 'suppliers' | 'ledger'>('stock');
  const [txTarget, setTxTarget] = useState<any | null>(null);
  const [txForm, setTxForm] = useState({ txType: 'STOCK_IN' as 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT', quantity: 10, referenceNote: '' });
  const [addOpen, setAddOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    sku: '',
    name: '',
    category: 'AMENITIES',
    supplierId: 1,
    unit: 'units',
    quantityOnHand: 25,
    reorderLevel: 10,
    unitCost: 150,
  });

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/inventory');
      setData(res);
      if (res.suppliers?.[0]) {
        setItemForm((f) => ({ ...f, supplierId: f.supplierId || res.suppliers[0].id }));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load inventory.');
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txTarget) return;
    try {
      await api.post('/api/inventory/transaction', { inventoryId: txTarget.id, ...txForm });
      onNotify('success', `Recorded ${txForm.txType.replace('_', ' ')} for ${txTarget.name}.`);
      setTxTarget(null);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Stock transaction failed.');
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/inventory', itemForm);
      onNotify('success', `Added ${itemForm.name} to inventory.`);
      setAddOpen(false);
      setItemForm({
        sku: '',
        name: '',
        category: 'AMENITIES',
        supplierId: data?.suppliers?.[0]?.id ?? 1,
        unit: 'units',
        quantityOnHand: 25,
        reorderLevel: 10,
        unitCost: 150,
      });
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add inventory item.');
    }
  };

  if (!data) {
    return (
      <div>
        <SectionHeader title="Inventory & Suppliers" />
        <LoadingRows />
      </div>
    );
  }

  const lowCount = data.items.filter((i: any) => i.isLowStock).length;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Inventory & Suppliers"
        subtitle={`Track supplies, cleaning materials, ingredients, and amenities. ${lowCount} item${lowCount === 1 ? '' : 's'} below reorder threshold.`}
        action={
          <button type="button" onClick={() => setAddOpen(true)} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg w-fit">
        <button type="button" onClick={() => setTab('stock')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'stock' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Stock Items ({data.items.length})
        </button>
        <button type="button" onClick={() => setTab('suppliers')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'suppliers' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Suppliers ({data.suppliers.length})
        </button>
        <button type="button" onClick={() => setTab('ledger')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'ledger' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Transactions
        </button>
      </div>

      {tab === 'stock' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">SKU</th>
                <th className="text-left px-4 py-3 font-medium">Item</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-left px-4 py-3 font-medium">Supplier</th>
                <th className="text-right px-4 py-3 font-medium">On Hand</th>
                <th className="text-right px-4 py-3 font-medium">Unit Cost</th>
                <th className="text-right px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.items.map((it: any) => (
                <tr key={it.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{it.sku}</td>
                  <td className="px-4 py-3 text-xs font-medium text-white">
                    {it.name}
                    {it.isLowStock && <span className="ml-2 text-red-400 font-normal">Low Stock</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{it.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{it.supplierName}</td>
                  <td className={`px-4 py-3 text-right font-mono text-xs tabular-nums ${it.isLowStock ? 'text-red-400 font-semibold' : 'text-emerald-400'}`}>
                    {it.quantityOnHand} {it.unit}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-300">{formatCurrency(it.unitCost)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setTxTarget(it);
                        setTxForm({ txType: 'STOCK_IN', quantity: 10, referenceNote: '' });
                      }}
                      className={`${btnSecondary} py-1 px-2.5 text-xs`}
                    >
                      <ArrowDownUp className="w-3.5 h-3.5" />
                      Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.suppliers.map((s: any) => (
            <div key={s.id} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5 space-y-1.5">
              <p className="text-sm font-semibold text-white">{s.name}</p>
              <p className="text-xs text-violet-300">{s.category}</p>
              <p className="text-xs text-slate-400">Contact: {s.contactPerson} · <span className="font-mono">{s.phone}</span></p>
              <p className="text-xs text-slate-500">{s.email} · {s.address}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Item</th>
                <th className="text-left px-4 py-3 font-medium">Type</th>
                <th className="text-right px-4 py-3 font-medium">Quantity</th>
                <th className="text-left px-4 py-3 font-medium">Note</th>
                <th className="text-left px-4 py-3 font-medium">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.transactions.map((tx: any) => (
                <tr key={tx.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{tx.createdAt.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-xs text-white">{tx.itemName}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{tx.txType.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-200">{tx.quantity}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{tx.referenceNote}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{tx.actorName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!txTarget} title={txTarget ? `Stock Adjustment — ${txTarget.name}` : ''} onClose={() => setTxTarget(null)}>
        {txTarget && (
          <form onSubmit={handleTx} className="space-y-4">
            <p className="text-xs text-slate-400">
              Current balance: <span className="font-mono text-white">{txTarget.quantityOnHand} {txTarget.unit}</span>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tx-type" className={labelClass}>Transaction Type</label>
                <select id="tx-type" className={inputClass} value={txForm.txType} onChange={(e) => setTxForm({ ...txForm, txType: e.target.value as any })}>
                  <option value="STOCK_IN">Stock In (+)</option>
                  <option value="STOCK_OUT">Stock Out (-)</option>
                  <option value="ADJUSTMENT">Set Exact Count</option>
                </select>
              </div>
              <div>
                <label htmlFor="tx-qty" className={labelClass}>Quantity</label>
                <input id="tx-qty" type="number" min={1} required className={inputClass} value={txForm.quantity} onChange={(e) => setTxForm({ ...txForm, quantity: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <label htmlFor="tx-note" className={labelClass}>Reference / PO Note</label>
              <input id="tx-note" className={inputClass} value={txForm.referenceNote} onChange={(e) => setTxForm({ ...txForm, referenceNote: e.target.value })} placeholder="PO-2026-142 delivery" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTxTarget(null)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Transaction</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={addOpen} title="Add Inventory Item" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAddItem} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-sku" className={labelClass}>SKU Code</label>
              <input id="inv-sku" required className={inputClass} value={itemForm.sku} onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })} placeholder="AMN-ROBE-L" />
            </div>
            <div>
              <label htmlFor="inv-cat" className={labelClass}>Category</label>
              <select id="inv-cat" className={inputClass} value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}>
                <option value="AMENITIES">Amenities</option>
                <option value="SUPPLIES">Supplies & Linen</option>
                <option value="CLEANING">Cleaning Materials</option>
                <option value="INGREDIENTS">F&B Ingredients</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="inv-name" className={labelClass}>Item Name</label>
            <input id="inv-name" required className={inputClass} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="Plush Cotton Bathrobes" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-sup" className={labelClass}>Supplier</label>
              <select id="inv-sup" className={inputClass} value={itemForm.supplierId} onChange={(e) => setItemForm({ ...itemForm, supplierId: Number(e.target.value) })}>
                {data.suppliers.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-unit" className={labelClass}>Unit</label>
              <input id="inv-unit" required className={inputClass} value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} placeholder="pcs / kg / bottles" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="inv-qty" className={labelClass}>Initial Qty</label>
              <input id="inv-qty" type="number" min={0} required className={inputClass} value={itemForm.quantityOnHand} onChange={(e) => setItemForm({ ...itemForm, quantityOnHand: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="inv-ro" className={labelClass}>Reorder Level</label>
              <input id="inv-ro" type="number" min={0} required className={inputClass} value={itemForm.reorderLevel} onChange={(e) => setItemForm({ ...itemForm, reorderLevel: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="inv-cost" className={labelClass}>Unit Cost (INR)</label>
              <input id="inv-cost" type="number" min={1} required className={inputClass} value={itemForm.unitCost} onChange={(e) => setItemForm({ ...itemForm, unitCost: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Add Stock Item</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
