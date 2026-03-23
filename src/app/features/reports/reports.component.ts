import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DecimalPipe } from '@angular/common';
import { InventoryService } from '../../core/services/inventory.service';
import { ToastService } from '../../core/services/toast.service';
import { DashboardStats, CategoryBreakdown, ProductWithStatus, StockMovement } from '../../core/models/inventory.model';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DecimalPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Reports &amp; Analytics</h1>
          <p class="page-sub">Inventory insights · Powered by Firebase</p>
        </div>
      </div>

      <!-- KPI Cards -->
      @if(stats(); as s) {
        <div class="reports-kpi">
          <div class="card report-card">
            <div class="r-icon">💰</div>
            <div class="r-label">Inventory Value</div>
            <div class="r-value">{{ s.totalInventoryValue | currency:'INR':'symbol':'1.0-0' }}</div>
            <div class="r-sub">Total stock value</div>
          </div>
          <div class="card report-card">
            <div class="r-icon">📦</div>
            <div class="r-label">Total SKUs</div>
            <div class="r-value">{{ s.totalProducts }}</div>
            <div class="r-sub">Unique products</div>
          </div>
          <div class="card report-card">
            <div class="r-icon">🔴</div>
            <div class="r-label">Stock-Out Rate</div>
            <div class="r-value" style="color:var(--red)">{{ stockOutRate() }}%</div>
            <div class="r-sub">{{ s.outOfStockCount }} of {{ s.totalProducts }} SKUs</div>
          </div>
          <div class="card report-card">
            <div class="r-icon">📋</div>
            <div class="r-label">Today's Movements</div>
            <div class="r-value" style="color:var(--accent)">{{ s.totalMovementsToday }}</div>
            <div class="r-sub">transactions today</div>
          </div>
        </div>
      } @else {
        <div class="reports-kpi">
          @for(n of [1,2,3,4]; track n) { <div class="card skeleton-card" style="min-height:130px;"></div> }
        </div>
      }

      <!-- Second row -->
      <div class="reports-row">

        <!-- Category Breakdown -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">📂 Category Breakdown</span>
          </div>
          @for(c of categories(); track c.category) {
            <div class="cat-row">
              <div class="cat-name">{{ c.category }}</div>
              <div class="cat-bar">
                <div class="cat-fill" [style.width.%]="c.percentage"></div>
              </div>
              <div class="cat-count">{{ c.count }}</div>
              <div class="cat-val">{{ c.totalValue | currency:'INR':'symbol':'1.0-0' }}</div>
            </div>
          } @empty {
            <div class="empty-state small"><p>No data yet</p></div>
          }
        </div>

        <!-- Stock Status Distribution -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">🥧 Status Distribution</span>
          </div>
          <div class="dist-list">
            @if(stats(); as s) {
              <div class="dist-row">
                <span class="dist-dot" style="background:var(--green)"></span>
                <span class="dist-label">In Stock</span>
                <div class="dist-bar-w">
                  <div class="dist-bar" style="background:var(--green)" [style.width.%]="pct(s.inStockCount, s.totalProducts)"></div>
                </div>
                <span class="dist-val">{{ s.inStockCount }}</span>
              </div>
              <div class="dist-row">
                <span class="dist-dot" style="background:var(--yellow)"></span>
                <span class="dist-label">Low Stock</span>
                <div class="dist-bar-w">
                  <div class="dist-bar" style="background:var(--yellow)" [style.width.%]="pct(s.lowStockCount, s.totalProducts)"></div>
                </div>
                <span class="dist-val">{{ s.lowStockCount }}</span>
              </div>
              <div class="dist-row">
                <span class="dist-dot" style="background:var(--red)"></span>
                <span class="dist-label">Out of Stock</span>
                <div class="dist-bar-w">
                  <div class="dist-bar" style="background:var(--red)" [style.width.%]="pct(s.outOfStockCount, s.totalProducts)"></div>
                </div>
                <span class="dist-val">{{ s.outOfStockCount }}</span>
              </div>
            }
          </div>
        </div>

        <!-- Top 5 by Value -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">💎 Top 5 by Stock Value</span>
          </div>
          <div class="top-list">
            @for(p of topByValue(); track p.id; let i = $index) {
              <div class="top-row">
                <span class="top-rank">#{{ i + 1 }}</span>
                <div class="top-info">
                  <div class="top-name">{{ p.name }}</div>
                  <div class="top-meta">{{ p.quantity }} units × {{ p.unitPrice | currency:'INR':'symbol':'1.0-0' }}</div>
                </div>
                <div class="top-value">{{ p.totalValue | currency:'INR':'symbol':'1.0-0' }}</div>
              </div>
            }
          </div>
        </div>

      </div>

      <!-- Movement Summary 30d -->
      <div class="card">
        <div class="card-header">
          <span class="card-title">📈 Movement Summary — Last 30 Days</span>
        </div>
        <div class="mov-summary-grid">
          @if(movSummary(); as ms) {
            <div class="ms-stat">
              <div class="mss-val" style="color:var(--green)">+{{ ms.inQty }}</div>
              <div class="mss-lbl">Units Received</div>
            </div>
            <div class="ms-stat">
              <div class="mss-val" style="color:var(--red)">-{{ ms.outQty }}</div>
              <div class="mss-lbl">Units Dispatched</div>
            </div>
            <div class="ms-stat">
              <div class="mss-val" style="color:var(--yellow)">{{ ms.adjCount }}</div>
              <div class="mss-lbl">Adjustments</div>
            </div>
            <div class="ms-stat">
              <div class="mss-val" style="color:var(--accent)">{{ ms.total }}</div>
              <div class="mss-lbl">Total Transactions</div>
            </div>
          }
        </div>
      </div>

      <!-- Export -->
      <div class="card">
        <div class="card-header"><span class="card-title">⬇ Export Data</span></div>
        <div class="export-group">
          <button class="btn-export" (click)="export('inventory')">📦 Inventory Report</button>
          <button class="btn-export" (click)="export('stockouts')">🔴 Stock-Out Report</button>
          <button class="btn-export" (click)="export('movements')">📋 Movement Log</button>
          <button class="btn-export" (click)="export('valuation')">💰 Valuation Report</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .reports-row { display:grid; grid-template-columns:1.5fr 1fr 1fr; gap:14px; }
    .cat-val { font-family:var(--mono); font-size:11px; color:var(--text3); min-width:90px; text-align:right; }
    .dist-list { padding:16px; display:flex; flex-direction:column; gap:12px; }
    .dist-row  { display:grid; grid-template-columns:10px 100px 1fr 36px; align-items:center; gap:10px; }
    .dist-dot  { width:10px; height:10px; border-radius:50%; }
    .dist-label{ font-size:12px; color:var(--text2); }
    .dist-bar-w{ height:8px; background:var(--surface3); border-radius:4px; overflow:hidden; }
    .dist-bar  { height:100%; border-radius:4px; transition:width .6s ease; }
    .dist-val  { font-family:var(--mono); font-size:12px; font-weight:700; color:var(--text); text-align:right; }
    .top-list  { padding:8px; }
    .top-row   { display:flex; align-items:center; gap:12px; padding:10px 10px; border-radius:8px; transition:background .1s; &:hover { background:var(--surface2); } }
    .top-rank  { font-size:11px; font-weight:800; color:var(--text3); width:22px; text-align:center; }
    .top-info  { flex:1; }
    .top-name  { font-size:13px; font-weight:600; color:var(--text); }
    .top-meta  { font-size:11px; color:var(--text3); margin-top:1px; font-family:var(--mono); }
    .top-value { font-family:var(--mono); font-size:13px; font-weight:700; color:var(--accent); }
    .mov-summary-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:1px; background:var(--border); }
    .ms-stat   { padding:20px; background:var(--surface); text-align:center; }
    .mss-val   { font-size:28px; font-weight:900; line-height:1; margin-bottom:6px; }
    .mss-lbl   { font-size:11px; font-weight:600; color:var(--text3); text-transform:uppercase; letter-spacing:.5px; }
    @media(max-width:900px) { .reports-row { grid-template-columns:1fr; } .mov-summary-grid { grid-template-columns:repeat(2,1fr); } }
  `]
})
export class ReportsComponent implements OnInit {
  private inv   = inject(InventoryService);
  private toast = inject(ToastService);

  stats        = signal<DashboardStats | null>(null);
  categories   = signal<CategoryBreakdown[]>([]);
  topByValue   = signal<ProductWithStatus[]>([]);
  movSummary   = signal<{ inQty:number; outQty:number; adjCount:number; total:number } | null>(null);
  stockOutRate = signal(0);

  private allProducts  : ProductWithStatus[] = [];
  private allMovements : StockMovement[]      = [];

  ngOnInit() {
    this.inv.getDashboardStats().subscribe(s => {
      this.stats.set(s);
      this.stockOutRate.set(s.totalProducts ? Math.round(s.outOfStockCount / s.totalProducts * 100) : 0);
    });
    this.inv.getCategoryBreakdown().subscribe(c => this.categories.set(c));
    this.inv.getProducts().subscribe(ps => {
      this.allProducts = ps;
      this.topByValue.set([...ps].sort((a, b) => b.totalValue - a.totalValue).slice(0, 5));
    });
    this.inv.getMovements(500).subscribe(ms => {
      this.allMovements = ms;
      const cutoff = Date.now() - 30 * 86400000;
      const recent = ms.filter(m => m.createdAt.getTime() > cutoff);
      this.movSummary.set({
        inQty:    recent.filter(m => m.type === 'IN').reduce((s, m) => s + m.quantity, 0),
        outQty:   recent.filter(m => m.type === 'OUT').reduce((s, m) => s + m.quantity, 0),
        adjCount: recent.filter(m => m.type === 'ADJUSTMENT').length,
        total:    recent.length
      });
    });
  }

  pct(val: number, total: number) { return total ? Math.round(val / total * 100) : 0; }

  export(type: string) {
    let rows: string[][] = [];
    let filename = '';

    if (type === 'inventory') {
      filename = 'inventory_report.csv';
      rows = [['Name','SKU','Category','Qty','Threshold','Unit Price','Total Value','Status','Location','Supplier']];
      this.allProducts.forEach(p => rows.push([p.name, p.sku, p.category, String(p.quantity), String(p.threshold), String(p.unitPrice), String(p.totalValue), p.status, p.location, p.supplier]));
    } else if (type === 'stockouts') {
      filename = 'stockout_report.csv';
      rows = [['Name','SKU','Status','Qty','Threshold','Days Out','Unit Price','Est Loss']];
      this.allProducts.filter(p => p.status !== 'in-stock').forEach(p =>
        rows.push([p.name, p.sku, p.status, String(p.quantity), String(p.threshold), String(p.daysOutOfStock ?? 0), String(p.unitPrice), String(p.unitPrice * 10)]));
    } else if (type === 'movements') {
      filename = 'movement_log.csv';
      rows = [['Date','Product','SKU','Type','Qty','Before','After','Reference','Note']];
      this.allMovements.forEach(m => rows.push([m.createdAt.toISOString(), m.productName, m.productSku, m.type, String(m.quantity), String(m.quantityBefore), String(m.quantityAfter), m.reference ?? '', m.note ?? '']));
    } else if (type === 'valuation') {
      filename = 'valuation_report.csv';
      rows = [['Category','Product','SKU','Qty','Unit Price','Total Value','Status']];
      [...this.allProducts].sort((a,b) => b.totalValue - a.totalValue).forEach(p =>
        rows.push([p.category, p.name, p.sku, String(p.quantity), String(p.unitPrice), String(p.totalValue), p.status]));
    }

    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type:'text/csv' })), download: filename });
    a.click();
    this.toast.info(`${filename} exported`);
  }
}
