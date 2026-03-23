import { Injectable, inject } from '@angular/core';
import {
  Firestore, collection, collectionData, doc, docData,
  addDoc, updateDoc, deleteDoc, query, orderBy, where,
  serverTimestamp, Timestamp, limit, getDocs
} from '@angular/fire/firestore';
import { Observable, combineLatest, map, from, switchMap, of } from 'rxjs';
import {
  Product, ProductWithStatus, StockMovement,
  MovementType, StockStatus, DashboardStats, CategoryBreakdown
} from '../models/inventory.model';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private firestore = inject(Firestore);

  private productsCol = collection(this.firestore, 'products');
  private movementsCol = collection(this.firestore, 'movements');

  // ── Helpers ──────────────────────────────────────────────
  private toDate(v: unknown): Date {
    if (!v) return new Date();
    if (v instanceof Timestamp) return v.toDate();
    if (v instanceof Date) return v;
    return new Date(v as string);
  }

  private getStatus(qty: number, threshold: number): StockStatus {
    if (qty === 0) return 'out-of-stock';
    if (qty <= threshold) return 'low-stock';
    return 'in-stock';
  }

  private mapProduct(raw: Record<string, any>, id: string): ProductWithStatus {
    const qty       = (raw['quantity'] as number) ?? 0;
    const threshold = (raw['threshold'] as number) ?? 0;
    const unitPrice = (raw['unitPrice'] as number) ?? 0;
    return {
      id,
      name:          raw['name'] as string ?? '',
      sku:           raw['sku'] as string ?? '',
      category:      raw['category'] as string ?? '',
      quantity:      qty,
      threshold,
      unitPrice,
      supplier:      raw['supplier'] as string ?? '',
      location:      raw['location'] as string ?? '',
      description:   raw['description'] as string ?? '',
      createdAt:     this.toDate(raw['createdAt']),
      updatedAt:     this.toDate(raw['updatedAt']),
      lastStockoutAt:raw['lastStockoutAt'] ? this.toDate(raw['lastStockoutAt']) : null,
      status:        this.getStatus(qty, threshold),
      totalValue:    qty * unitPrice,
      daysOutOfStock: raw['lastStockoutAt']
        ? Math.floor((Date.now() - this.toDate(raw['lastStockoutAt']).getTime()) / 86400000)
        : 0
    };
  }

  private mapMovement(raw: Record<string, any>, id: string): StockMovement {
    return {
      id,
      productId:      raw['productId'] as string ?? '',
      productName:    raw['productName'] as string ?? '',
      productSku:     raw['productSku'] as string ?? '',
      type:           raw['type'] as MovementType ?? 'IN',
      quantity:       raw['quantity'] as number ?? 0,
      quantityBefore: raw['quantityBefore'] as number ?? 0,
      quantityAfter:  raw['quantityAfter'] as number ?? 0,
      reference:      raw['reference'] as string ?? '',
      note:           raw['note'] as string ?? '',
      performedBy:    raw['performedBy'] as string ?? '',
      createdAt:      this.toDate(raw['createdAt'])
    };
  }

  // ── Products ─────────────────────────────────────────────
  getProducts(): Observable<ProductWithStatus[]> {
    const q = query(this.productsCol, orderBy('name'));
    return collectionData(q, { idField: 'id' }).pipe(
      map(docs => docs.map(d => this.mapProduct(d as Record<string, any>, (d as any)['id'])))
    );
  }

  getProduct(id: string): Observable<ProductWithStatus | null> {
    return docData(doc(this.productsCol, id), { idField: 'id' }).pipe(
      map(d => d ? this.mapProduct(d as Record<string, any>, id) : null)
    );
  }

  getLowStockProducts(): Observable<ProductWithStatus[]> {
    return this.getProducts().pipe(
      map(ps => ps.filter(p => p.status === 'low-stock' || p.status === 'out-of-stock'))
    );
  }

  getOutOfStockProducts(): Observable<ProductWithStatus[]> {
    return this.getProducts().pipe(map(ps => ps.filter(p => p.status === 'out-of-stock')));
  }

  async addProduct(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const ref = await addDoc(this.productsCol, {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastStockoutAt: data.quantity === 0 ? serverTimestamp() : null
    });
    if (data.quantity > 0) {
      await this.addMovement({
        productId:      ref.id,
        productName:    data.name,
        productSku:     data.sku,
        type:           'IN',
        quantity:       data.quantity,
        quantityBefore: 0,
        quantityAfter:  data.quantity,
        reference:      'Initial Stock',
        note:           'Product created',
        performedBy:    'System'
      });
    }
    return ref.id;
  }

  async updateProduct(id: string, data: Partial<Product>): Promise<void> {
    await updateDoc(doc(this.productsCol, id), {
      ...data,
      updatedAt: serverTimestamp()
    });
  }

  async deleteProduct(id: string): Promise<void> {
    await deleteDoc(doc(this.productsCol, id));
  }

  // ── Stock Movements ──────────────────────────────────────
  getMovements(limitTo = 100): Observable<StockMovement[]> {
    const q = query(this.movementsCol, orderBy('createdAt', 'desc'), limit(limitTo));
    return collectionData(q, { idField: 'id' }).pipe(
      map(docs => docs.map(d => this.mapMovement(d as Record<string, any>, (d as any)['id'])))
    );
  }

  getMovementsForProduct(productId: string): Observable<StockMovement[]> {
    const q = query(
      this.movementsCol,
      where('productId', '==', productId),
      orderBy('createdAt', 'desc')
    );
    return collectionData(q, { idField: 'id' }).pipe(
      map(docs => docs.map(d => this.mapMovement(d as Record<string, any>, (d as any)['id'])))
    );
  }

  async addMovement(data: Omit<StockMovement, 'id' | 'createdAt'>): Promise<void> {
    await addDoc(this.movementsCol, { ...data, createdAt: serverTimestamp() });
  }

  // ── Stock-In / Stock-Out Operations ──────────────────────
  async stockIn(product: ProductWithStatus, qty: number, ref: string, note: string): Promise<void> {
    const newQty = product.quantity + qty;
    await updateDoc(doc(this.productsCol, product.id!), {
      quantity:  newQty,
      updatedAt: serverTimestamp()
    });
    await this.addMovement({
      productId:      product.id!,
      productName:    product.name,
      productSku:     product.sku,
      type:           'IN',
      quantity:       qty,
      quantityBefore: product.quantity,
      quantityAfter:  newQty,
      reference:      ref,
      note,
      performedBy:    'Operator'
    });
  }

  async stockOut(product: ProductWithStatus, qty: number, ref: string, note: string): Promise<void> {
    const newQty = Math.max(0, product.quantity - qty);
    const updates: Record<string, any> = { quantity: newQty, updatedAt: serverTimestamp() };
    if (newQty === 0) updates['lastStockoutAt'] = serverTimestamp();
    await updateDoc(doc(this.productsCol, product.id!), updates);
    await this.addMovement({
      productId:      product.id!,
      productName:    product.name,
      productSku:     product.sku,
      type:           'OUT',
      quantity:       qty,
      quantityBefore: product.quantity,
      quantityAfter:  newQty,
      reference:      ref,
      note,
      performedBy:    'Operator'
    });
  }

  async adjustStock(product: ProductWithStatus, newQty: number, note: string): Promise<void> {
    const updates: Record<string, any> = { quantity: newQty, updatedAt: serverTimestamp() };
    if (newQty === 0 && product.quantity > 0) updates['lastStockoutAt'] = serverTimestamp();
    await updateDoc(doc(this.productsCol, product.id!), updates);
    await this.addMovement({
      productId:      product.id!,
      productName:    product.name,
      productSku:     product.sku,
      type:           'ADJUSTMENT',
      quantity:       Math.abs(newQty - product.quantity),
      quantityBefore: product.quantity,
      quantityAfter:  newQty,
      reference:      'ADJ',
      note,
      performedBy:    'Operator'
    });
  }

  // ── Dashboard Stats ──────────────────────────────────────
  getDashboardStats(): Observable<DashboardStats> {
    return combineLatest([this.getProducts(), this.getMovements(500)]).pipe(
      map(([products, movements]) => {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        return {
          totalProducts:        products.length,
          inStockCount:         products.filter(p => p.status === 'in-stock').length,
          lowStockCount:        products.filter(p => p.status === 'low-stock').length,
          outOfStockCount:      products.filter(p => p.status === 'out-of-stock').length,
          totalInventoryValue:  products.reduce((s, p) => s + p.totalValue, 0),
          totalMovementsToday:  movements.filter(m => m.createdAt >= today).length
        };
      })
    );
  }

  getCategoryBreakdown(): Observable<CategoryBreakdown[]> {
    return this.getProducts().pipe(
      map(products => {
        const map = new Map<string, { count: number; value: number }>();
        products.forEach(p => {
          const cat = p.category || 'Uncategorised';
          const cur = map.get(cat) ?? { count: 0, value: 0 };
          map.set(cat, { count: cur.count + 1, value: cur.value + p.totalValue });
        });
        const total = products.length || 1;
        return Array.from(map.entries())
          .map(([category, d]) => ({
            category, count: d.count, totalValue: d.value,
            percentage: Math.round(d.count / total * 100)
          }))
          .sort((a, b) => b.count - a.count);
      })
    );
  }

  // ── Seed Demo Data ───────────────────────────────────────
  async seedDemoData(): Promise<void> {
    const snap = await getDocs(query(this.productsCol, limit(1)));
    if (!snap.empty) return; // already seeded

    const demo: Array<Omit<Product, 'id' | 'createdAt' | 'updatedAt'>> = [
      { name: 'Wireless Keyboard Pro',   sku: 'EL-WK001', category: 'Electronics',  quantity: 142, threshold: 20,  unitPrice: 1299,  supplier: 'TechMart India',  location: 'Rack A1', lastStockoutAt: null },
      { name: 'USB-C Hub 7-Port',        sku: 'EL-UH007', category: 'Electronics',  quantity: 8,   threshold: 15,  unitPrice: 2499,  supplier: 'TechMart India',  location: 'Rack A2', lastStockoutAt: null },
      { name: 'Office Chair Mesh',       sku: 'FN-OC101', category: 'Furniture',    quantity: 0,   threshold: 5,   unitPrice: 8500,  supplier: 'FurnCo Pvt Ltd',  location: 'Floor B', lastStockoutAt: new Date(Date.now() - 3*86400000) },
      { name: 'A4 Paper Ream 500s',      sku: 'ST-AP500', category: 'Stationery',   quantity: 312, threshold: 50,  unitPrice: 250,   supplier: 'OfficeZone',      location: 'Shelf C3',lastStockoutAt: null },
      { name: 'Laptop Stand Aluminium',  sku: 'EL-LS003', category: 'Electronics',  quantity: 4,   threshold: 10,  unitPrice: 1899,  supplier: 'TechMart India',  location: 'Rack A3', lastStockoutAt: null },
      { name: 'Whiteboard Marker Set',   sku: 'ST-WM010', category: 'Stationery',   quantity: 0,   threshold: 10,  unitPrice: 180,   supplier: 'OfficeZone',      location: 'Shelf C1',lastStockoutAt: new Date(Date.now() - 5*86400000) },
      { name: 'HDMI Cable 2m',           sku: 'EL-HD200', category: 'Electronics',  quantity: 67,  threshold: 20,  unitPrice: 399,   supplier: 'TechMart India',  location: 'Rack A4', lastStockoutAt: null },
      { name: 'Standing Desk',           sku: 'FN-SD201', category: 'Furniture',    quantity: 3,   threshold: 4,   unitPrice: 22000, supplier: 'FurnCo Pvt Ltd',  location: 'Floor A', lastStockoutAt: null },
      { name: 'Hand Sanitizer 500ml',    sku: 'HL-SN500', category: 'Health',       quantity: 0,   threshold: 30,  unitPrice: 120,   supplier: 'CleanBuddy',      location: 'Shelf D1',lastStockoutAt: new Date(Date.now() - 2*86400000) },
      { name: 'Coffee Pods Box/50',      sku: 'BR-CP050', category: 'Breakroom',    quantity: 18,  threshold: 20,  unitPrice: 650,   supplier: 'BrewHaven',       location: 'Kitchen', lastStockoutAt: null },
      { name: 'Monitor 27" 4K',          sku: 'EL-MN270', category: 'Electronics',  quantity: 22,  threshold: 5,   unitPrice: 28000, supplier: 'TechMart India',  location: 'Rack B1', lastStockoutAt: null },
      { name: 'Thermal Receipt Paper',   sku: 'ST-TP080', category: 'Stationery',   quantity: 7,   threshold: 15,  unitPrice: 95,    supplier: 'OfficeZone',      location: 'Shelf C2',lastStockoutAt: null },
    ];

    for (const p of demo) {
      await this.addProduct(p);
    }
  }
}
