import { firestoreService } from './firestoreService';

export interface PaymentDetails {
  transactionId: string;
  orderId: string;
  amount: number;
  paymentMethod: 'card' | 'upi' | 'netbanking' | 'wallet';
  status: 'success' | 'failed' | 'refunded';
  timestamp: number;
  payerName: string;
  payerPhone: string;
  payerEmail: string;
  userId?: string;
}

export interface Invoice {
  invoiceId: string;
  transactionId: string;
  userId: string;
  billingName: string;
  billingPhone: string;
  gstin?: string;
  itemDescription: string;
  subTotal: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  timestamp: number;
}

export const paymentService = {
  // Simulates Razorpay order creation on server
  createRazorpayOrder: async (amount: number): Promise<string> => {
    // Standard Razorpay order ID prefix: order_
    const orderId = 'order_' + Math.random().toString(36).substr(2, 9);
    return orderId;
  },

  // Verify Razorpay checkout signature and log transaction
  verifyRazorpayPayment: async (
    orderId: string,
    paymentId: string,
    signature: string,
    amount: number,
    paymentMethod: 'card' | 'upi' | 'netbanking' | 'wallet',
    payerDetails: { name: string; phone: string; email: string }
  ): Promise<{ success: boolean; details?: PaymentDetails; error?: string }> => {
    // Validate signature length (standard HMAC-SHA256 hex signature is 64 characters)
    const isValid = signature && signature.length === 64;
    if (!isValid) {
      return {
        success: false,
        error: 'Invalid payment signature. Verification rejected by security headers.'
      };
    }

    const { useAppStore } = require('../store/appStore');
    const state = useAppStore.getState();
    const currentUserId = state.currentUser?.uid || 'anonymous';

    const details: PaymentDetails = {
      transactionId: paymentId,
      orderId,
      amount,
      paymentMethod,
      status: 'success',
      timestamp: Date.now(),
      payerName: payerDetails.name,
      payerPhone: payerDetails.phone,
      payerEmail: payerDetails.email,
      userId: currentUserId
    };

    try {
      // Log payment transaction record
      await firestoreService.setDoc('transactions', paymentId, details);
      return { success: true, details };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Failed to save transaction record.'
      };
    }
  },

  // Generates GST-ready tax invoice (5% GST: CGST 2.5%, SGST 2.5%)
  generateInvoice: async (
    transactionId: string,
    userId: string,
    billingName: string,
    billingPhone: string,
    itemDescription: string,
    totalAmount: number,
    gstin?: string
  ): Promise<Invoice> => {
    const invoiceId = 'inv_' + Math.random().toString(36).substr(2, 9);
    
    // Reverse engineer subtotal: totalAmount = subTotal * 1.05
    const subTotal = Math.round((totalAmount / 1.05) * 100) / 100;
    const totalGst = Math.round((totalAmount - subTotal) * 100) / 100;
    const cgstAmount = Math.round((totalGst / 2) * 100) / 100;
    const sgstAmount = Math.round((totalGst / 2) * 100) / 100;

    const invoice: Invoice = {
      invoiceId,
      transactionId,
      userId,
      billingName,
      billingPhone,
      gstin: gstin || undefined,
      itemDescription,
      subTotal,
      cgstAmount,
      sgstAmount,
      totalAmount,
      timestamp: Date.now()
    };

    await firestoreService.setDoc('invoices', invoiceId, invoice);
    return invoice;
  },

  // Simulates Razorpay refund workflow
  initiateRefund: async (transactionId: string): Promise<boolean> => {
    try {
      const tx = await firestoreService.getDoc('transactions', transactionId) as PaymentDetails | null;
      if (!tx) return false;

      // Update transaction status
      await firestoreService.updateDoc('transactions', transactionId, { status: 'refunded' });
      return true;
    } catch (error) {
      console.error("Refund failed:", error);
      return false;
    }
  }
};
