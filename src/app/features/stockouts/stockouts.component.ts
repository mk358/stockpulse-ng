import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventoryService } from '../../core/services/inventory.service';
import { ToastService } from '../../core/services/toast.service';
import { ProductWithStatus } from '../../core/models/inventory.model';

@Component({
  selector: 'app-stockouts',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, DecimalPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Stock-Outs</h1>
          <p class="page-sub">Products that are out or critically low · Live Firebase data</p>
        </div>
        <button class="btn-ghost" (click)="exportCSV()">⬇ Export Report</button>
      </div>

      <!-- KPI pills -->
      <div class="so-kpis">
        <div class="so-kpi">
          <div class="kpi-v" style="color:var(--red)">{{ outProducts().length }}</div>
          <div class="kpi-l">Out of Stock</div>
        </div>
        <div class="so-kpi">
          <div class="kpi-v" style="color:var(--yellow)">{{ lowProducts().length }}</div>
          <div class="kpi-l">Low Stock</div>
        </div>
        <div class="so-kpi">
          <div class="kpi-v" style="color:var(--accent)">{{ estLoss() | currency:'INR':'symbol':'1.0-0' }}</div>
          <div class="kpi-l">Est. Lost Revenue</div>
        </div>
        <div class="so-kpi">
          <div class="kpi-v" style="color:var(--text)">{{ allCritical().length }}</div>
          <div class="kpi-l">Total Critical SKUs</div>
        </div>
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th>Category</th>
              <th>Current Qty</th>
              <th>Threshold</th>
              <th>Last Stockout</th>
              <th>Days Out</th>
              <th>Est. Loss (10×)</th>
              <th>Priority</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for(p of allCritical(); track p.id) {
              <tr>
                <td>
                  <div class="td-primary">{{ p.name }}</div>
                  <div class="td-sku">{{ p.supplier }}</div>
                </td>
                <td class="td-sku">{{ p.sku }}</td>
                <td>{{ p.category }}</td>
                <td>
                  <span class="td-mono" [class.qty-low]="p.status==='low-stock'" [class.qty-out]="p.status==='out-of-stock'">
                    {{ p.quantity }}
                  </span>
                </td>
                <td class="td-mono" style="color:var(--text3)">{{ p.threshold }}</td>
                <td style="color:var(--text3); font-size:12px">
                  {{ p.lastStockoutAt ? (p.lastStockoutAt | date:'dd MMM yyyy') : '—' }}
                </td>
                <td>
                  <span class="td-mono" [class.qty-out]="p.status==='out-of-stock'" [class.qty-low]="p.status==='low-stock'">
                    {{ p.daysOutOfStock }}d
                  </span>
                </td>
                <td class="td-mono">{{ (p.unitPrice * 10) | currency:'INR':'symbol':'1.0-0' }}</td>
                <td>
                  @if(p.status === 'out-of-stock') {
                    <span class="badge badge-hi">HIGH</span>
                  } @else {
                    <span class="badge badge-med">MEDIUM</span>
                  }
                </td>
                <td>
                  <div class="action-cell">
                    <button class="act-btn success" (click)="openRestock(p)">Restock</button>
                    <button class="act-btn" (click)="openAdjust(p)">Adjust</button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="10">
                <div class="empty-state"><span>🎉</span><p>All products are well stocked!</p></div>
              </td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Restock Modal -->
    @if(showRestock()) {
      <div class="modal-overlay" (click)="closeOverlay($event, 'restock')">
        <div class="modal">
          <div class="modal-header">
            📥 Restock — {{ selectedProduct()?.name }}
            <button class="modal-close" (click)="showRestock.set(false)">✕</button>
          </div>
          <div class="modal-body">
            <div class="stock-info">
              <div><div class="si-label">Current Stock</div><div class="si-value qty-out">{{ selectedProduct()?.quantity }}</div></div>
              <div><div class="si-label">Threshold</div><div class="si-value">{{ selectedProduct()?.threshold }}</div></div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label>Quantity to Add *</label>
                <input type="number" [(ngModel)]="actionQty" min="1" placeholder="0" />
              </div>
              <div class="form-group">
                <label>PO / Reference</label>
                <input [(ngModel)]="actionRef" placeholder="e.g. PO-2024-010" />
              </div>
              <div class="form-group full">
                <label>Note</label>
                <input [(ngModel)]="actionNote" placeholder="e.g. Emergency restock" />
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="showRestock.set(false)">Cancel</button>
            <button class="btn-primary" (click)="saveRestock()" [disabled]="saving()">
              {{ saving() ? 'Saving…' : 'Confirm Restock' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Adjust Modal -->
    @if(showAdjust()) {
      <div class="modal-overlay" (click)="closeOverlay($event, 'adjust')">
        <div class="modal">
          <div class="modal-header">
            🔧 Adjust Stock — {{ selectedProduct()?.name }}
            <button class="modal-close" (click)="showAdjust.set(false)">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>New Quantity *</label>
                <input type="number" [(ngModel)]="actionQty" min="0" placeholder="0" />
              </div>
              <div class="form-group full">
                <label>Reason *</label>
                <input [(ngModel)]="actionNote" placeholder="e.g. Damaged goods, Count correction…" />
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="showAdjust.set(false)">Cancel</button>
            <button class="btn-primary" (click)="saveAdjust()" [disabled]="saving()">
              {{ saving() ? 'Saving…' : 'Save Adjustment' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .so-kpis { display:flex; gap:12px; flex-wrap:wrap; }
    .so-kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px 20px; min-width:140px; }
    .kpi-v { font-size:26px; font-weight:900; line-height:1; margin-bottom:4px; }
    .kpi-l { font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; letter-spacing:.5px; }
    .stock-info { display:flex; gap:24px; padding:14px 16px; background:var(--surface2); border-radius:10px; border:1px solid var(--border); }
    .si-label { font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; margin-bottom:4px; }
    .si-value { font-size:28px; font-weight:900; font-family:var(--mono); color:var(--text); }
  `]
})
export class StockoutsComponent implements OnInit {
  private inv   = inject(InventoryService);
  private toast = inject(ToastService);

  outProducts = signal<ProductWithStatus[]>([]);
  lowProducts = signal<ProductWithStatus[]>([]);
  allCritical = signal<ProductWithStatus[]>([]);
  estLoss     = signal(0);

  showRestock = signal(false);
  showAdjust  = signal(false);
  selectedProduct = signal<ProductWithStatus | null>(null);
  saving      = signal(false);
  actionQty   = 0;
  actionRef   = '';
  actionNote  = '';

  ngOnInit() {
    this.inv.getProducts().subscribe(ps => {
      const out = ps.filter(p => p.status === 'out-of-stock');
      const low = ps.filter(p => p.status === 'low-stock');
      this.outProducts.set(out);
      this.lowProducts.set(low);
      this.allCritical.set([...out, ...low].sort((a, b) => a.quantity - b.quantity));
      this.estLoss.set(out.reduce((s, p) => s + p.unitPrice * 10, 0));
    });
  }

  openRestock(p: ProductWithStatus) {
    this.selectedProduct.set(p); this.actionQty = 0; this.actionRef = ''; this.actionNote = '';
    this.showRestock.set(true);
  }

  openAdjust(p: ProductWithStatus) {
    this.selectedProduct.set(p); this.actionQty = p.quantity; this.actionNote = '';
    this.showAdjust.set(true);
  }

  async saveRestock() {
    const p = this.selectedProduct();
    if (!p || this.actionQty <= 0) { this.toast.error('Enter valid quantity'); return; }
    this.saving.set(true);
    try {
      await this.inv.stockIn(p, this.actionQty, this.actionRef, this.actionNote || 'Restock');
      this.toast.success(`Restocked ${p.name} with ${this.actionQty} units`);
      this.showRestock.set(false);
    } catch { this.toast.error('Failed to restock'); }
    finally { this.saving.set(false); }
  }

  async saveAdjust() {
    const p = this.selectedProduct();
    if (!p || this.actionQty < 0) { this.toast.error('Enter valid quantity'); return; }
    if (!this.actionNote.trim()) { this.toast.error('Please enter a reason'); return; }
    this.saving.set(true);
    try {
      await this.inv.adjustStock(p, this.actionQty, this.actionNote);
      this.toast.success(`Stock adjusted for ${p.name}`);
      this.showAdjust.set(false);
    } catch { this.toast.error('Failed to adjust stock'); }
    finally { this.saving.set(false); }
  }

  closeOverlay(e: MouseEvent, which: 'restock' | 'adjust') {
    if ((e.target as HTMLElement).classList.contains('modal-overlay')) {
      which === 'restock' ? this.showRestock.set(false) : this.showAdjust.set(false);
    }
  }

  exportCSV() {
    const rows = [['Product','SKU','Category','Qty','Threshold','Status','Last Stockout','Days Out','Est Loss','Supplier']];
    this.allCritical().forEach(p => rows.push([
      p.name, p.sku, p.category, String(p.quantity), String(p.threshold), p.status,
      p.lastStockoutAt ? p.lastStockoutAt.toISOString() : '',
      String(p.daysOutOfStock ?? 0),
      String(p.unitPrice * 10), p.supplier
    ]));
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type:'text/csv' })), download:'stockouts.csv' });
    a.click();
    this.toast.info('Stock-out report exported');
  }
}
