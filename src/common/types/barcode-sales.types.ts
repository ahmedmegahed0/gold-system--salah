export interface BarcodeSaleItemDto {
  barcode: string;
  goldPricePerGram: number;
  makingChargePerGram: number;
  finalPrice?: number;
}

export interface BarcodeCheckoutDto {
  items: BarcodeSaleItemDto[];
  customerId?: string;
  customerName?: string;
  phoneNumber?: string;
  country?: string;
}

export type UpdateBarcodeInvoiceDto = Partial<BarcodeCheckoutDto>;

export type BarcodeInvoiceStatusFilter = 'ACTIVE' | 'CANCELLED';

export type BarcodeInvoiceSort =
  | '-createdAt'
  | 'createdAt'
  | '-totalAmount'
  | 'totalAmount';

export type BarcodeInvoicePageSize = 10 | 20 | 50;

export interface BarcodeInvoicesQueryParams {
  page: number;
  limit: BarcodeInvoicePageSize | number;
  search?: string;
  status?: BarcodeInvoiceStatusFilter;
  sort?: BarcodeInvoiceSort;
}

export interface PaginatedBarcodeInvoices {
  items: BarcodeInvoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  /** True when the backend returned pagination metadata or an already-paginated batch */
  serverPaginated: boolean;
}

export interface BarcodeInvoiceCustomer {
  _id: string;
  fullName: string;
  name?: string;
  phone?: string;
  phoneNumber?: string;
  country?: string;
  address?: string;
}

export interface BarcodeInvoiceUserRef {
  _id?: string;
  fullName?: string;
}

export interface BarcodeInvoiceItem {
  barcode: string;
  title: string;
  karat: number;
  weight: number;
  goldPricePerGram: number;
  makingChargePerGram: number;
  itemTotal: number;
  images?: string[];
}

export interface BarcodeInvoice {
  _id: string;
  invoiceNumber: string;
  publicToken?: string;
  customer: BarcodeInvoiceCustomer | string;
  customerCountry?: string;
  items: BarcodeInvoiceItem[];
  totalAmount: number;
  status: 'ACTIVE' | 'CANCELLED';
  cashier?: BarcodeInvoiceUserRef;
  createdBy?: BarcodeInvoiceUserRef | string;
  seller?: BarcodeInvoiceUserRef | string;
  soldBy?: BarcodeInvoiceUserRef | string;
  actionBy?: BarcodeInvoiceUserRef | string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicBarcodeInvoiceItem {
  barcode?: string;
  title: string;
  karat: number;
  netWeight: number;
  goldPricePerGram: number;
  finalPrice: number;
}

export interface PublicBarcodeInvoice {
  invoiceNumber: string;
  status: 'ACTIVE' | 'CANCELLED';
  createdAt: string;
  customer: {
    fullName: string;
    country: string;
    phoneNumber?: string | null;
  };
  totalNetWeight: number;
  totalAmount: number;
  items: PublicBarcodeInvoiceItem[];
}
