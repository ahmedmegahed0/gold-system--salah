export type DailyLedgerInflowSource =
  | 'BARCODE_SALE'
  | 'SCRAP_SALE'
  | 'BULLION_SALE'
  | 'INCOME'
  | 'QUICK_INCOME';

export type DailyLedgerOutflowSource = 'SCRAP_PURCHASE' | 'EXPENSE';

export type ReceivableInvoiceType = 'BARCODE' | 'SCRAP_SALE';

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
  invoiceNumber?: string;
  createdAt: string;
  customerName?: string;
  customerPhone?: string;
  title?: string;
  reason?: string;
  note?: string;
  amount?: number;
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

export interface UpdateRemainingDto {
  remainingAmount: number;
  remainingNote?: string;
}

export type UpdateBarcodeRemainingDto = UpdateRemainingDto;

export interface CreateQuickExpenseDto {
  title: string;
  amount: number;
}

export interface CreateQuickIncomeDto {
  title: string;
  amount: number;
  note?: string;
}

export interface LinkExchangeDto {
  barcodeInvoiceId?: string;
  scrapInvoiceId?: string;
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
  barcodeInvoiceId?: string;
  scrapInvoiceId?: string;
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

export interface ReceivableItem {
  invoiceId: string;
  invoiceType: ReceivableInvoiceType;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  exchangeScrapAmount?: number;
  remainingNote?: string;
  createdAt?: string;
}

export interface ReceivablesResponse {
  totalRemaining: number;
  count: number;
  items: ReceivableItem[];
}

export interface SettleReceivableDto {
  invoiceId: string;
  invoiceType: ReceivableInvoiceType;
  amount: number;
  note?: string;
}
