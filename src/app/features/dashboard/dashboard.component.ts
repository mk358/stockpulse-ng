import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DecimalPipe, CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { InventoryService } from '../../core/services/inventory.service';
import { DashboardStats, ProductWithStatus, StockMovement } from '../../core/models/inventory.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, DecimalPipe, CurrencyPipe, RouterLink],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Dashboard</h1>
          <p class="page-sub">Live inventory overview · Firebase real-time sync</p>
        </div>
        <div class="header-right">
          <a routerLink="/inventory" class="btn-primary">+ Add Product</a>
        </div>
      </div>

      <!-- ── KPI Cards ── -->
      @if(stats(); as s) {
        <div class="kpi-grid">
          <div class="kpi-card" style="--accent-c: var(--green)">
            <div class="kpi-icon">✅</div>
            <div class="kpi-label">In Stock</div>
            <div class="kpi-value">{{ s.inStockCount }}</div>
            <div class="kpi-sub">of {{ s.totalProducts }} SKUs</div>
          </div>
          <div class="kpi-card" style="--accent-c: var(--yellow)">
            <div class="kpi-icon">⚠️</div>
            <div class="kpi-label">Low Stock</div>
            <div class="kpi-value">{{ s.lowStockCount }}</div>
            <div class="kpi-sub">Below reorder point</div>
          </div>
          <div class="kpi-card" style="--accent-c: var(--red)">
            <div class="kpi-icon">🔴</div>
            <div class="kpi-label">Out of Stock</div>
            <div class="kpi-value">{{ s.outOfStockCount }}</div>
            <div class="kpi-sub">Needs restocking</div>
          </div>
          <div class="kpi-card" style="--accent-c: var(--accent)">
            <div class="kpi-icon">💰</div>
            <div class="kpi-label">Inventory Value</div>
            <div class="kpi-value kpi-value-sm">{{ s.totalInventoryValue | currency:'INR':'symbol':'1.0-0' }}</div>
            <div class="kpi-sub">{{ s.totalMovementsToday }} movements today</div>
          </div>
        </div>
      } @else {
        <div class="kpi-grid skeleton-grid">
          @for(n of [1,2,3,4]; track n) { <div class="kpi-card skeleton-card"></div> }
        </div>
      }

      <!-- ── Main Grid ── -->
      <div class="dash-grid">

        <!-- Bar Chart: Top 8 by stock -->
        <div class="card chart-card">
          <div class="card-header">
            <span class="card-title">📊 Stock Level Overview</span>
            <span class="card-badge">Top 8 products</span>
          </div>
          <div class="bar-chart">
            @for(p of topProducts(); track p.id) {
              <div class="bar-row">
                <div class="bar-label" [title]="p.name">{{ p.name }}</div>
                <div class="bar-track">
                  <div class="bar-fill"
                       [class.bar-warn]="p.status === 'low-stock'"
                       [class.bar-danger]="p.status === 'out-of-stock'"
                       [style.width.%]="barPct(p.quantity)">
                  </div>
                </div>
                <div class="bar-qty" [class.qty-low]="p.status==='low-stock'" [class.qty-out]="p.status==='out-of-stock'">
                  {{ p.quantity | number }}
                </div>
              </div>
            } @empty {
              <div class="empty-state"><p>Loading products…</p></div>
            }
          </div>
        </div>

        <!-- Low Stock Alerts -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">⚠️ Low Stock Alerts</span>
            <a routerLink="/stockouts" class="card-link">View all →</a>
          </div>
          <div class="alert-list">
            @for(p of lowStockProducts(); track p.id) {
              <div class="alert-row">
                <div class="alert-info">
                  <div class="alert-name">{{ p.name }}</div>
                  <div class="alert-meta">{{ p.sku }} · {{ p.location }}</div>
                </div>
                <div class="alert-qty" [class.qty-low]="p.status==='low-stock'" [class.qty-out]="p.status==='out-of-stock'">
                  {{ p.quantity }}/{{ p.threshold }}
                </div>
              </div>
            } @empty {
              <div class="empty-state small"><span>🎉</span><p>All items well stocked</p></div>
            }
          </div>
        </div>

        <!-- Out of Stock -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">🔴 Out of Stock</span>
            <a routerLink="/stockouts" class="card-link">Restock →</a>
          </div>
          <div class="alert-list">
            @for(p of outOfStockProducts(); track p.id) {
              <div class="alert-row">
                <div class="alert-info">
                  <div class="alert-name">{{ p.name }}</div>
                  <div class="alert-meta">{{ p.sku }} · {{ p.supplier }}</div>
                </div>
                <span class="badge badge-out">0 units</span>
              </div>
            } @empty {
              <div class="empty-state small"><span>✅</span><p>No stock-outs right now</p></div>
            }
          </div>
        </div>

        <!-- Recent Activity -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">📋 Recent Activity</span>
            <a routerLink="/movements" class="card-link">All movements →</a>
          </div>
          <div class="activity-feed">
            @for(m of recentMovements(); track m.id) {
              <div class="act-row">
                <span class="act-dot" [class]="'act-' + m.type.toLowerCase()"></span>
                <div class="act-body">
                  <div class="act-text">
                    <strong>{{ m.productName }}</strong>
                    {{ m.type === 'IN' ? '＋' : m.type === 'OUT' ? '－' : '±' }}{{ m.quantity }} units
                    @if(m.reference) { <span class="act-ref">({{ m.reference }})</span> }
                  </div>
                  <div class="act-time">{{ m.createdAt | date:'dd MMM · HH:mm' }}</div>
                </div>
              </div>
            } @empty {
              <div class="empty-state small"><p>No activity recorded yet</p></div>
            }
          </div>
        </div>

      </div>
    </div>
  `,
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  private inv = inject(InventoryService);

  stats             = signal<DashboardStats | null>(null);
  topProducts       = signal<ProductWithStatus[]>([]);
  lowStockProducts  = signal<ProductWithStatus[]>([]);
  outOfStockProducts= signal<ProductWithStatus[]>([]);
  recentMovements   = signal<StockMovement[]>([]);
  private maxQty    = 1;

  ngOnInit() {
    this.inv.getDashboardStats().subscribe(s => this.stats.set(s));
    this.inv.getProducts().subscribe(ps => {
      const sorted = [...ps].sort((a, b) => b.quantity - a.quantity);
      this.topProducts.set(sorted.slice(0, 8));
      this.maxQty = sorted[0]?.quantity || 1;
      this.lowStockProducts.set(ps.filter(p => p.status === 'low-stock'));
      this.outOfStockProducts.set(ps.filter(p => p.status === 'out-of-stock'));
    });
    this.inv.getMovements(15).subscribe(m => this.recentMovements.set(m));
  }

  barPct(qty: number): number {
    return Math.round((qty / this.maxQty) * 100);
  }
}
