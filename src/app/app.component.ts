import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ToastService } from './core/services/toast.service';
import { InventoryService } from './core/services/inventory.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  toastService = inject(ToastService);
  private inv = inject(InventoryService);

  sidebarOpen = signal(false);
  outOfStockCount = signal(0);

  ngOnInit() {
    this.inv.seedDemoData().catch(() => {});
    this.inv.getOutOfStockProducts().subscribe(p => this.outOfStockCount.set(p.length));
  }

  hamClick() {
    this.sidebarOpen.update(v => !v);
  }
  overlayClick() {
    this.sidebarOpen.set(false)
  }
  
  closeMobile() { if (window.innerWidth < 768) this.sidebarOpen.set(false); }

  toastIcon(type: string) {
    return { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' }[type] ?? 'ℹ️';
  }
}
