import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventoryService } from '../../core/services/inventory.service';
import { ToastService } from '../../core/services/toast.service';
import { ProductWithStatus, ProductFormData, StockStatus } from '../../core/models/inventory.model';

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DecimalPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Inventory</h1>
          <p class="page-sub">{{ filtered().length }} products · Firebase real-time</p>
        </div>
        <div class="header-right">
          <button class="btn-ghost" (click)="exportCSV()">⬇ Export CSV</button>
          <button class="btn-primary" (click)="openAdd()">+ Add Product</button>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="toolbar">
        <div class="search-box">
          <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          <input type="text" placeholder="Search by name, SKU, category…" [(ngModel)]="search" />
        </div>
        <select class="filter-select" [(ngModel)]="catFilter">
          <option value="">All Categories</option>
          @for(c of categories(); track c) { <option [value]="c">{{ c }}</option> }
        </select>
        <select class="filter-select" [(ngModel)]="statusFilter">
          <option value="">All Status</option>
          <option value="in-stock">In Stock</option>
          <option value="low-stock">Low Stock</option>
          <option value="out-of-stock">Out of Stock</option>
        </select>
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th (click)="sort('name')">Product {{ sortIcon('name') }}</th>
              <th (click)="sort('category')">Category {{ sortIcon('category') }}</th>
              <th>SKU</th>
              <th (click)="sort('quantity')">Qty {{ sortIcon('quantity') }}</th>
              <th>Threshold</th>
              <th (click)="sort('unitPrice')">Unit Price {{ sortIcon('unitPrice') }}</th>
              <th (click)="sort('totalValue')">Stock Value {{ sortIcon('totalValue') }}</th>
              <th>Location</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for(p of filtered(); track p.id) {
              <tr>
                <td>
                  <div class="td-primary">{{ p.name }}</div>
                  <div class="td-sku">{{ p.supplier }}</div>
                </td>
                <td>{{ p.category }}</td>
                <td class="td-sku">{{ p.sku }}</td>
                <td>
                  <span class="td-mono" [class.qty-low]="p.status==='low-stock'" [class.qty-out]="p.status==='out-of-stock'" [class.qty-ok]="p.status==='in-stock'">
                    {{ p.quantity | number }}
                  </span>
                </td>
                <td class="td-mono" style="color:var(--text3)">{{ p.threshold }}</td>
                <td class="td-mono">{{ p.unitPrice | currency:'INR':'symbol':'1.0-0' }}</td>
                <td class="td-mono">{{ p.totalValue | currency:'INR':'symbol':'1.0-0' }}</td>
                <td style="color:var(--text3)">{{ p.location }}</td>
                <td>
                  @switch(p.status) {
                    @case('in-stock')    { <span class="badge badge-ok">In Stock</span> }
                    @case('low-stock')   { <span class="badge badge-low">Low Stock</span> }
                    @case('out-of-stock'){ <span class="badge badge-out">Out of Stock</span> }
                  }
                </td>
                <td>
                  <div class="action-cell">
                    <button class="act-btn success" (click)="openMovement(p,'IN')">+In</button>
                    <button class="act-btn danger"  (click)="openMovement(p,'OUT')">−Out</button>
                    <button class="act-btn"         (click)="openEdit(p)">Edit</button>
                    <button class="act-btn danger"  (click)="delete(p)">Del</button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="10">
                <div class="empty-state"><span>📭</span><p>No products found</p></div>
              </td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- ░░ ADD / EDIT MODAL ░░ -->
    @if(showModal()) {
      <div class="modal-overlay" (click)="closeModal($event)">
        <div class="modal">
          <div class="modal-header">
            {{ editingId() ? 'Edit Product' : 'Add Product' }}
            <button class="modal-close" (click)="showModal.set(false)">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Product Name *</label>
                <input [(ngModel)]="form.name" placeholder="e.g. Wireless Keyboard" />
              </div>
              <div class="form-group">
                <label>SKU *</label>
                <input [(ngModel)]="form.sku" placeholder="e.g. EL-WK001" />
              </div>
              <div class="form-group">
                <label>Category *</label>
                <input [(ngModel)]="form.category" list="catList" placeholder="e.g. Electronics" />
                <datalist id="catList">
                  @for(c of categories(); track c) { <option [value]="c"> }
                </datalist>
              </div>
              <div class="form-group">
                <label>Location</label>
                <input [(ngModel)]="form.location" placeholder="e.g. Rack A1" />
              </div>
              <div class="form-group">
                <label>Quantity *</label>
                <input type="number" [(ngModel)]="form.quantity" min="0" placeholder="0" />
              </div>
              <div class="form-group">
                <label>Low Stock Threshold</label>
                <input type="number" [(ngModel)]="form.threshold" min="0" placeholder="10" />
              </div>
              <div class="form-group">
                <label>Unit Price (₹)</label>
                <input type="number" [(ngModel)]="form.unitPrice" min="0" step="0.01" placeholder="0.00" />
              </div>
              <div class="form-group">
                <label>Supplier</label>
                <input [(ngModel)]="form.supplier" placeholder="Supplier name" />
              </div>
              <div class="form-group full">
                <label>Description</label>
                <textarea [(ngModel)]="form.description" rows="2" placeholder="Optional notes…"></textarea>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="showModal.set(false)">Cancel</button>
            <button class="btn-primary" (click)="save()" [disabled]="saving()">
              {{ saving() ? 'Saving…' : (editingId() ? 'Update Product' : 'Add Product') }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ░░ MOVEMENT MODAL ░░ -->
    @if(showMovModal()) {
      <div class="modal-overlay" (click)="closeMovModal($event)">
        <div class="modal">
          <div class="modal-header">
            {{ movType() === 'IN' ? '📥 Stock In' : '📤 Stock Out' }} — {{ movProduct()?.name }}
            <button class="modal-close" (click)="showMovModal.set(false)">✕</button>
          </div>
          <div class="modal-body">
            <div class="stock-info">
              <div class="si-label">Current Stock</div>
              <div class="si-value" [class.qty-out]="movProduct()?.quantity === 0">{{ movProduct()?.quantity }}</div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>Quantity *</label>
                <input type="number" [(ngModel)]="movQty" min="1" placeholder="0" />
              </div>
              <div class="form-group">
                <label>Reference / Order #</label>
                <input [(ngModel)]="movRef" placeholder="e.g. PO-2024-001" />
              </div>
              <div class="form-group full">
                <label>Note</label>
                <input [(ngModel)]="movNote" placeholder="Optional note…" />
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="showMovModal.set(false)">Cancel</button>
            <button class="btn-primary" (click)="saveMovement()" [disabled]="saving()">
              {{ saving() ? 'Saving…' : 'Record Movement' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .stock-info { display:flex; align-items:center; gap:16px; padding:14px 16px; background:var(--surface2); border-radius:10px; border:1px solid var(--border); }
    .si-label { font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; }
    .si-value { font-size:28px; font-weight:900; font-family:var(--mono); color:var(--text); }
  `]
})
export class InventoryComponent implements OnInit {
  private inv   = inject(InventoryService);
  private toast = inject(ToastService);

  products  = signal<ProductWithStatus[]>([]);
  search    = '';
  catFilter = '';
  statusFilter = '';
  sortKey   = 'name';
  sortDir   = 1;

  showModal    = signal(false);
  showMovModal = signal(false);
  editingId    = signal<string | null>(null);
  saving       = signal(false);

  movProduct = signal<ProductWithStatus | null>(null);
  movType    = signal<'IN' | 'OUT'>('IN');
  movQty     = 0;
  movRef     = '';
  movNote    = '';

  form: ProductFormData = this.emptyForm();

  categories = computed(() => [...new Set(this.products().map(p => p.category).filter(Boolean))].sort());

  filtered = computed(() => {
    const q  = this.search.toLowerCase();
    const c  = this.catFilter;
    const st = this.statusFilter as StockStatus | '';
    let list = this.products().filter(p => {
      const mq  = !q  || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      const mc  = !c  || p.category === c;
      const ms  = !st || p.status === st;
      return mq && mc && ms;
    });
    list = list.sort((a, b) => {
      const av = (a as any)[this.sortKey] ?? '';
      const bv = (b as any)[this.sortKey] ?? '';
      return av < bv ? -this.sortDir : av > bv ? this.sortDir : 0;
    });
    return list;
  });

  ngOnInit() { this.inv.getProducts().subscribe(p => this.products.set(p)); }

  sort(key: string) {
    this.sortDir = this.sortKey === key ? -this.sortDir : 1;
    this.sortKey = key;
  }
  sortIcon(key: string) { return this.sortKey === key ? (this.sortDir === 1 ? '↑' : '↓') : '⇅'; }

  emptyForm(): ProductFormData {
    return { name:'', sku:'', category:'', quantity:0, threshold:10, unitPrice:0, supplier:'', location:'', description:'' };
  }

  openAdd() { this.editingId.set(null); this.form = this.emptyForm(); this.showModal.set(true); }

  openEdit(p: ProductWithStatus) {
    this.editingId.set(p.id!);
    this.form = { name:p.name, sku:p.sku, category:p.category, quantity:p.quantity, threshold:p.threshold, unitPrice:p.unitPrice, supplier:p.supplier, location:p.location, description:p.description };
    this.showModal.set(true);
  }

  async save() {
    if (!this.form.name.trim() || !this.form.sku.trim()) { this.toast.error('Name and SKU are required'); return; }
    this.saving.set(true);
    try {
      const id = this.editingId();
      if (id) {
        await this.inv.updateProduct(id, this.form);
        this.toast.success('Product updated ✅');
      } else {
        if (this.products().find(p => p.sku === this.form.sku)) { this.toast.error('SKU already exists'); return; }
        await this.inv.addProduct({ ...this.form, lastStockoutAt: null });
        this.toast.success('Product added ✅');
      }
      this.showModal.set(false);
    } catch { this.toast.error('Failed to save product'); }
    finally { this.saving.set(false); }
  }

  async delete(p: ProductWithStatus) {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try { await this.inv.deleteProduct(p.id!); this.toast.warning(`Deleted ${p.name}`); }
    catch { this.toast.error('Failed to delete'); }
  }

  openMovement(p: ProductWithStatus, type: 'IN' | 'OUT') {
    this.movProduct.set(p); this.movType.set(type); this.movQty = 0; this.movRef = ''; this.movNote = '';
    this.showMovModal.set(true);
  }

  async saveMovement() {
    const p = this.movProduct();
    if (!p || this.movQty <= 0) { this.toast.error('Enter a valid quantity'); return; }
    if (this.movType() === 'OUT' && this.movQty > p.quantity) { this.toast.error('Insufficient stock'); return; }
    this.saving.set(true);
    try {
      if (this.movType() === 'IN') await this.inv.stockIn(p, this.movQty, this.movRef, this.movNote);
      else await this.inv.stockOut(p, this.movQty, this.movRef, this.movNote);
      this.toast.success(`Movement recorded for ${p.name}`);
      this.showMovModal.set(false);
    } catch { this.toast.error('Failed to record movement'); }
    finally { this.saving.set(false); }
  }

  closeModal(e: MouseEvent)    { if ((e.target as HTMLElement).classList.contains('modal-overlay')) this.showModal.set(false); }
  closeMovModal(e: MouseEvent) { if ((e.target as HTMLElement).classList.contains('modal-overlay')) this.showMovModal.set(false); }

  exportCSV() {
    const rows = [['Name','SKU','Category','Quantity','Threshold','Unit Price','Total Value','Status','Location','Supplier']];
    this.products().forEach(p => rows.push([p.name, p.sku, p.category, String(p.quantity), String(p.threshold), String(p.unitPrice), String(p.totalValue), p.status, p.location, p.supplier]));
    const csv  = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'inventory.csv' });
    a.click(); URL.revokeObjectURL(a.href);
    this.toast.info('Inventory exported');
  }
}
