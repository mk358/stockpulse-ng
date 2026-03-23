import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventoryService } from '../../core/services/inventory.service';
import { ToastService } from '../../core/services/toast.service';
import { StockMovement, ProductWithStatus, MovementType } from '../../core/models/inventory.model';

@Component({
  selector: 'app-movements',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, DecimalPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Stock Movements</h1>
          <p class="page-sub">Full audit trail · {{ movements().length }} records</p>
        </div>
        <div class="header-right">
          <button class="btn-ghost" (click)="exportCSV()">⬇ Export CSV</button>
          <button class="btn-primary" (click)="openModal()">+ Record Movement</button>
        </div>
      </div>

      <!-- Summary pills -->
      <div class="mov-summary">
        <div class="ms-pill">
          <span class="ms-icon" style="color:var(--green)">📥</span>
          <div>
            <div class="ms-val">{{ inCount() }}</div>
            <div class="ms-lbl">Stock In (units)</div>
          </div>
        </div>
        <div class="ms-pill">
          <span class="ms-icon" style="color:var(--red)">📤</span>
          <div>
            <div class="ms-val">{{ outCount() }}</div>
            <div class="ms-lbl">Stock Out (units)</div>
          </div>
        </div>
        <div class="ms-pill">
          <span class="ms-icon" style="color:var(--yellow)">🔧</span>
          <div>
            <div class="ms-val">{{ adjCount() }}</div>
            <div class="ms-lbl">Adjustments</div>
          </div>
        </div>
        <div class="ms-pill">
          <span class="ms-icon" style="color:var(--accent)">📋</span>
          <div>
            <div class="ms-val">{{ movements().length }}</div>
            <div class="ms-lbl">Total Records</div>
          </div>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="toolbar">
        <div class="search-box">
          <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          <input type="text" placeholder="Search product, reference…" [(ngModel)]="search" />
        </div>
        <select class="filter-select" [(ngModel)]="typeFilter">
          <option value="">All Types</option>
          <option value="IN">📥 Stock In</option>
          <option value="OUT">📤 Stock Out</option>
          <option value="ADJUSTMENT">🔧 Adjustment</option>
        </select>
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date &amp; Time</th>
              <th>Product</th>
              <th>SKU</th>
              <th>Type</th>
              <th>Qty Change</th>
              <th>Before</th>
              <th>After</th>
              <th>Reference</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            @for(m of filtered(); track m.id) {
              <tr>
                <td class="td-mono" style="font-size:11px; color:var(--text3)">{{ m.createdAt | date:'dd MMM yyyy · HH:mm' }}</td>
                <td class="td-primary">{{ m.productName }}</td>
                <td class="td-sku">{{ m.productSku }}</td>
                <td>
                  @switch(m.type) {
                    @case('IN')         { <span class="badge badge-in">Stock In</span> }
                    @case('OUT')        { <span class="badge badge-out">Stock Out</span> }
                    @case('ADJUSTMENT') { <span class="badge badge-adj">Adjustment</span> }
                  }
                </td>
                <td>
                  <span class="td-mono" [style.color]="m.type==='IN' ? 'var(--green)' : m.type==='OUT' ? 'var(--red)' : 'var(--yellow)'">
                    {{ m.type === 'IN' ? '+' : m.type === 'OUT' ? '-' : '±' }}{{ m.quantity }}
                  </span>
                </td>
                <td class="td-mono" style="color:var(--text3)">{{ m.quantityBefore }}</td>
                <td class="td-mono">{{ m.quantityAfter }}</td>
                <td class="td-mono" style="font-size:11px">{{ m.reference || '—' }}</td>
                <td style="color:var(--text3); max-width:160px; overflow:hidden; text-overflow:ellipsis;">{{ m.note || '—' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="9">
                <div class="empty-state"><span>📋</span><p>No movements recorded yet</p></div>
              </td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Record Movement Modal -->
    @if(showModal()) {
      <div class="modal-overlay" (click)="closeOverlay($event)">
        <div class="modal">
          <div class="modal-header">
            Record Stock Movement
            <button class="modal-close" (click)="showModal.set(false)">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>Product *</label>
              <select [(ngModel)]="selProductId">
                <option value="">— Select Product —</option>
                @for(p of products(); track p.id) {
                  <option [value]="p.id">{{ p.name }} ({{ p.sku }}) · Stock: {{ p.quantity }}</option>
                }
              </select>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>Movement Type *</label>
                <select [(ngModel)]="selType">
                  <option value="IN">📥 Stock In</option>
                  <option value="OUT">📤 Stock Out</option>
                  <option value="ADJUSTMENT">🔧 Adjustment</option>
                </select>
              </div>
              <div class="form-group">
                <label>{{ selType === 'ADJUSTMENT' ? 'New Quantity' : 'Quantity' }} *</label>
                <input type="number" [(ngModel)]="selQty" min="0" placeholder="0" />
              </div>
              <div class="form-group">
                <label>Reference / Order #</label>
                <input [(ngModel)]="selRef" placeholder="e.g. PO-2024-001" />
              </div>
              <div class="form-group">
                <label>Date &amp; Time</label>
                <input type="datetime-local" [(ngModel)]="selDate" />
              </div>
              <div class="form-group full">
                <label>Note</label>
                <input [(ngModel)]="selNote" placeholder="Optional note…" />
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="showModal.set(false)">Cancel</button>
            <button class="btn-primary" (click)="saveMovement()" [disabled]="saving()">
              {{ saving() ? 'Saving…' : 'Record' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .mov-summary { display:flex; gap:12px; flex-wrap:wrap; }
    .ms-pill { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px 18px; display:flex; align-items:center; gap:12px; min-width:160px; }
    .ms-icon { font-size:22px; }
    .ms-val  { font-size:22px; font-weight:900; color:var(--text); line-height:1; }
    .ms-lbl  { font-size:11px; font-weight:600; color:var(--text3); text-transform:uppercase; letter-spacing:.4px; margin-top:3px; }
  `]
})
export class MovementsComponent implements OnInit {
  private inv   = inject(InventoryService);
  private toast = inject(ToastService);

  movements  = signal<StockMovement[]>([]);
  products   = signal<ProductWithStatus[]>([]);
  search     = '';
  typeFilter = '';

  showModal  = signal(false);
  saving     = signal(false);
  selProductId = '';
  selType: MovementType = 'IN';
  selQty   = 0;
  selRef   = '';
  selNote  = '';
  selDate  = new Date().toISOString().slice(0, 16);

  inCount  = computed(() => this.movements().filter(m => m.type === 'IN').reduce((s, m) => s + m.quantity, 0));
  outCount = computed(() => this.movements().filter(m => m.type === 'OUT').reduce((s, m) => s + m.quantity, 0));
  adjCount = computed(() => this.movements().filter(m => m.type === 'ADJUSTMENT').length);

  filtered = computed(() => {
    const q  = this.search.toLowerCase();
    const t  = this.typeFilter;
    return this.movements().filter(m => {
      const mq = !q || m.productName.toLowerCase().includes(q) || (m.reference ?? '').toLowerCase().includes(q);
      const mt = !t || m.type === t;
      return mq && mt;
    });
  });

  ngOnInit() {
    this.inv.getMovements(200).subscribe(m => this.movements.set(m));
    this.inv.getProducts().subscribe(p => this.products.set(p));
  }

  openModal() {
    this.selProductId = ''; this.selType = 'IN'; this.selQty = 0; this.selRef = ''; this.selNote = '';
    this.selDate = new Date().toISOString().slice(0, 16);
    this.showModal.set(true);
  }

  async saveMovement() {
    if (!this.selProductId) { this.toast.error('Select a product'); return; }
    if (this.selQty <= 0)   { this.toast.error('Enter valid quantity'); return; }

    const p = this.products().find(x => x.id === this.selProductId);
    if (!p) { this.toast.error('Product not found'); return; }
    if (this.selType === 'OUT' && this.selQty > p.quantity) { this.toast.error('Insufficient stock'); return; }

    this.saving.set(true);
    try {
      if (this.selType === 'IN')  await this.inv.stockIn(p, this.selQty, this.selRef, this.selNote);
      else if (this.selType === 'OUT') await this.inv.stockOut(p, this.selQty, this.selRef, this.selNote);
      else await this.inv.adjustStock(p, this.selQty, this.selNote || 'Manual adjustment');
      this.toast.success('Movement recorded ✅');
      this.showModal.set(false);
    } catch { this.toast.error('Failed to record movement'); }
    finally { this.saving.set(false); }
  }

  closeOverlay(e: MouseEvent) {
    if ((e.target as HTMLElement).classList.contains('modal-overlay')) this.showModal.set(false);
  }

  exportCSV() {
    const rows = [['Date','Product','SKU','Type','Qty','Before','After','Reference','Note']];
    this.movements().forEach(m => rows.push([
      m.createdAt.toISOString(), m.productName, m.productSku, m.type,
      String(m.quantity), String(m.quantityBefore), String(m.quantityAfter),
      m.reference ?? '', m.note ?? ''
    ]));
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type:'text/csv' })), download:'movements.csv' });
    a.click();
    this.toast.info('Movements exported');
  }
}
