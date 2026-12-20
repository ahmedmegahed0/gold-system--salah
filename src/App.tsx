import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './core/context/AuthContext';
import { ProtectedRoute } from './core/guards/ProtectedRoute';
import { RoleGuard } from './core/guards/RoleGuard';
import { AppLayout } from './components/layout/AppLayout';

import { LoginPage } from './pages/auth/LoginPage';
import { OtpPage } from './pages/auth/OtpPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyInvoicePage } from './pages/public/VerifyInvoicePage';
import { InventoryPage } from './pages/workspace/InventoryPage';
import { ScrapPage } from './pages/workspace/ScrapPage';
import { ScrapPurchasesPage } from './pages/workspace/ScrapPurchasesPage';
import { MeltingPage } from './pages/workspace/MeltingPage';
import { BullionInventoryPage } from './pages/workspace/BullionInventoryPage';
import { ScrapInvoicesPage } from './pages/workspace/ScrapInvoicesPage';
import { ScrapSalesCounterPage } from './pages/workspace/ScrapSalesCounterPage';
import { EmployeesPage } from './pages/workspace/EmployeesPage';
import { CategoriesPage } from './pages/workspace/CategoriesPage';
import { AuditPage } from './pages/workspace/AuditPage';
import { LedgerPage } from './pages/workspace/LedgerPage';
import { DailyLedgerPage } from './pages/workspace/DailyLedgerPage';
import { PurchasesLedgerPage } from './pages/workspace/PurchasesLedgerPage';
import { ExpensesPage } from './pages/workspace/ExpensesPage';

import { BullionSalesCounterPage } from './pages/workspace/BullionSalesCounterPage';
import { BullionInvoicesPage } from './pages/workspace/BullionInvoicesPage';
import { CustomersPage } from './pages/workspace/CustomersPage';
import { SuppliersPage } from './pages/workspace/SuppliersPage';
import { ProfitLedgerPage } from './pages/workspace/ProfitLedgerPage';
import { IncomesPage } from './pages/workspace/IncomesPage';
import { BarcodeInventoryPage } from './pages/workspace/BarcodeInventoryPage';
import { BarcodeSalesWorkspacePage } from './pages/workspace/BarcodeSalesWorkspacePage';
import { BarcodeInvoicesPage } from './pages/workspace/BarcodeInvoicesPage';

// Silver Module
import { SilverInventoryPage } from './pages/workspace/SilverInventoryPage';
import { SilverSalesCounterPage } from './pages/workspace/SilverSalesCounterPage';
import { SilverScrapPurchasesPage } from './pages/workspace/SilverScrapPurchasesPage';
import { SilverSalesInvoicesPage } from './pages/workspace/SilverSalesInvoicesPage';
import { SilverScrapInvoicesPage } from './pages/workspace/SilverScrapInvoicesPage';
import { SilverSafePage } from './pages/workspace/SilverSafePage';
import { SilverReportsPage } from './pages/workspace/SilverReportsPage';

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes (No AuthGuard / No AppLayout) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-invoice/:token" element={<VerifyInvoicePage />} />

          {/* Auth Flow for Owner */}
          <Route path="/otp" element={<OtpPage />} />

          {/* Protected Main Workspace */}
          <Route path="/" element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              {/* Default redirect based on strict roles logic inside components, but here we default to sales or dashboard */}
              <Route index element={<Navigate to="/barcode-sales" replace />} />

              {/* Both Roles */}
              <Route path="daily-ledger" element={<DailyLedgerPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="suppliers" element={<SuppliersPage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="incomes" element={<IncomesPage />} />
              <Route path="scrap-sales" element={<ScrapSalesCounterPage />} />
              <Route path="scrap-invoices" element={<ScrapInvoicesPage />} />
              <Route path="bullion-sales" element={<BullionSalesCounterPage />} />
              <Route path="bullion-invoices" element={<BullionInvoicesPage />} />
              <Route path="barcode-sales" element={<BarcodeSalesWorkspacePage />} />
              <Route path="barcode-invoices" element={<BarcodeInvoicesPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="bullion-inventory" element={<BullionInventoryPage />} />
              <Route path="barcode-inventory" element={<BarcodeInventoryPage />} />
              <Route path="scrap" element={<ScrapPage />} />
              <Route path="scrap-purchases" element={<ScrapPurchasesPage />} />
              <Route path="melting" element={<MeltingPage />} />

              {/* Silver Module Routes */}
              <Route path="silver-inventory" element={<SilverInventoryPage />} />
              <Route path="silver-sales" element={<SilverSalesCounterPage />} />
              <Route path="silver-sales-invoices" element={<SilverSalesInvoicesPage />} />
              <Route path="silver-scrap" element={<SilverScrapPurchasesPage />} />
              <Route path="silver-scrap-invoices" element={<SilverScrapInvoicesPage />} />
              <Route path="silver-safe" element={<SilverSafePage />} />
              <Route path="silver-reports" element={<SilverReportsPage />} />

              {/* Owner Only Routes */}
              <Route element={<RoleGuard allowedRole="OWNER" />}>
                {/* Categories are protected by role */}
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="audit" element={<AuditPage />} />
                <Route path="ledger" element={<LedgerPage />} />
                <Route path="purchases-ledger" element={<PurchasesLedgerPage />} />
                <Route path="profits-ledger" element={<ProfitLedgerPage />} />
                {/* <Route path="notifications" element={<NotificationsPage />} /> */}
              </Route>

              {/* Unauthorized Fallback */}
              <Route path="unauthorized" element={
                <div className="flex items-center justify-center h-full flex-col gap-4">
                  <h1 className="text-4xl text-charcoal font-bold">403</h1>
                  <p className="text-gray-500">غير مصرح لك بالوصول إلى هذه الصفحة</p>
                </div>
              } />
            </Route>
          </Route>

          {/* Catch All */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;
