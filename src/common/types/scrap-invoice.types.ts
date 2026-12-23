export interface CreateScrapInvoiceDto {
  customer?: string;
  customerName?: string;
  customerPhone?: string;
  itemDescription?: string;
  karat: 18 | 21 | 24;
  weight: number;
  goldPriceToday: number;
  makingChargesPerGram: number;
  totalPrice?: number; // optional override for manual total
}

export type UpdateScrapInvoiceDto = Partial<CreateScrapInvoiceDto>;

export interface ScrapInvoice {
  _id?: string;
  id?: string;
  invoiceNumber: string;
  customer: string | { _id?: string; id?: string; fullName: string; phoneNumber?: string };
  customerName?: string;
  customerPhone?: string;
  itemDescription?: string;
  displayItemLabel?: string;
  karat: 18 | 21 | 24;
  weight: number;
  goldPriceToday: number;
  makingChargesPerGram: number;
  totalPrice: number;
  status?: 'COMPLETED' | 'CANCELLED';
  actionBy: string | { _id?: string; id?: string; fullName: string; role?: string };
  createdAt: string;
}

export interface ScrapInvoiceFilters {
  status?: 'COMPLETED' | 'CANCELLED';
  invoiceNumber?: string;
  customerName?: string;
  customerPhone?: string;
}
