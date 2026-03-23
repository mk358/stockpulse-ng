export type StockStatus = 'in-stock' | 'low-stock' | 'out-of-stock';
export type MovementType = 'IN' | 'OUT' | 'ADJUSTMENT';
export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Product {
  id?: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  threshold: number;
  unitPrice: number;
  supplier: string;
  location: string;
  description?: string;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
  lastStockoutAt?: Date | null;
}

export interface ProductWithStatus extends Product {
  status: StockStatus;
  totalValue: number;
  daysOutOfStock?: number;
}

export interface StockMovement {
  id?: string;
  productId: string;
  productName: string;
  productSku: string;
  type: MovementType;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  reference?: string;
  note?: string;
  performedBy?: string;
  createdAt: Date;
}

export interface DashboardStats {
  totalProducts: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalInventoryValue: number;
  totalMovementsToday: number;
}

export interface CategoryBreakdown {
  category: string;
  count: number;
  totalValue: number;
  percentage: number;
}

export interface ProductFormData {
  name: string;
  sku: string;
  category: string;
  quantity: number;
  threshold: number;
  unitPrice: number;
  supplier: string;
  location: string;
  description?: string;
}
