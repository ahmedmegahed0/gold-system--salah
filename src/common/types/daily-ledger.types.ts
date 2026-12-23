export type DailyLedgerInflowSource = 'BARCODE_SALE' | 'SCRAP_SALE' | 'BULLION_SALE';

export type DailyLedgerOutflowSource = 'SCRAP_PURCHASE' | 'EXPENSE';

export interface DailyLedgerItemLine {
  title: string;
  karat: number | string;
  weight: number;
  price: number;
}

export interface DailyLedgerInflowRow {
  id: string;
  source: DailyLedgerInflowSource;
  sourceLabel: string;
  invoiceNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone?: string;
  items: DailyLedgerItemLine[];
  totalAmount: number;
  paidAmount: number;
  expectedPaidAmount?: number;
  isPaidAmountSynced?: boolean;
  remainingAmount: number;
  remainingNote?: string;
  exchangeGroupId?: string | null;
  exchangeScrapAmount: number;
  isExchange: boolean;
  actionBy: string;
}

export interface DailyLedgerOutflowRow {
  id: string;
  source: DailyLedgerOutflowSource;
  sourceLabel: string;
  refNumber?: string | null;
  createdAt: string;
  customerName: string;
  title: string;
  karat?: number | null;
  weight?: number | null;
  amount: number;
  cashOutAmount: number;
  exchangeGroupId?: string | null;
  isExchange: boolean;
  category?: string;
  notes?: string;
  actionBy: string;
}

export interface DailyLedgerSummary {
  totalInflowCash: number;
  totalOutflowCash: number;
  totalRemainingAmount: number;
  netDayCash: number;
}

export interface DailyLedgerBook {
  date: string;
  period: {
    start: string;
    end: string;
  };
  summary: DailyLedgerSummary;
  inflowRows: DailyLedgerInflowRow[];
  outflowRows: DailyLedgerOutflowRow[];
}

export interface UpdateBarcodeRemainingDto {
  remainingAmount: number;
  remainingNote?: string;
}

export interface CreateQuickExpenseDto {
  title: string;
  amount: number;
}

export interface LinkExchangeDto {
  barcodeInvoiceId: string;
  scrapPurchaseIds: string[];
  reverseScrapSafeOutflow?: boolean;
}

export interface LinkExchangeResult {
  exchangeGroupId: string;
  invoiceNumber: string;
  purchaseNumber?: string;
  purchaseNumbers?: string[];
  linkedPurchasesCount?: number;
  newGoldTotal: number;
  scrapDiscount: number;
  netIncreasePaid: number;
  safeReconciled: boolean;
}

export interface UnlinkExchangeDto {
  barcodeInvoiceId: string;
  reverseScrapSafeInflow?: boolean;
}

export interface UnlinkExchangeResult {
  exchangeGroupId: string;
  invoiceNumber: string;
  unlinkedPurchasesCount: number;
  restoredScrapTotal: number;
  newPaidAmount: number;
  reverseScrapSafeInflow: boolean;
}
