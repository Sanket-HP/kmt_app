import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, Switch, Alert } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { PassType } from '../../types/database';
import QRCode from 'react-native-qrcode-svg';
import { ShieldCheck, Info, X, CreditCard, Smartphone, Landmark, FileText } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTInput, KMTEmptyState } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import RazorpayCheckoutView from '../../components/RazorpayCheckoutView';

export default function DigitalPassScreen({ navigation }: any) {
  const { passes, purchasePass, verifyPaymentAndActivate, currentUser } = useAppStore();
  const [selectedPassType, setSelectedPassType] = useState<PassType>('student');
  const [durationMonths, setDurationMonths] = useState<number>(1);
  const [buying, setBuying] = useState(false);
  const [showPurchaseCard, setShowPurchaseCard] = useState(false);

  // Checkout Modal states
  const [showCheckout, setShowCheckout] = useState(false);
  const [billingName, setBillingName] = useState('');
  const [billingPhone, setBillingPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'upi' | 'netbanking' | 'wallet'>('card');
  
  // Credentials inputs
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [upiId, setUpiId] = useState('');
  const [selectedBank, setSelectedBank] = useState('SBI');
  const [selectedWallet, setSelectedWallet] = useState('Paytm');
  const [simulateFailure, setSimulateFailure] = useState(false);
  
  // Invoice view states
  const [invoiceDetails, setInvoiceDetails] = useState<any>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [razorpayOrderId, setRazorpayOrderId] = useState('');
  const [tempPassId, setTempPassId] = useState('');

  const activePass = passes.find(p => p.status === 'active');
  const passFare = getPassFare(selectedPassType, durationMonths);

  // Pre-load billing info from currentUser profile
  useEffect(() => {
    if (currentUser) {
      setBillingName(currentUser.name || '');
      setBillingPhone(currentUser.phone || '');
    }
  }, [currentUser]);

  function getPassFare(type: PassType, months: number) {
    let base = 250;
    if (type === 'monthly') base = 500;
    if (type === 'senior') base = 150;
    return base * months;
  }

  const handlePurchaseInitiate = () => {
    setShowCheckout(true);
  };

  const handlePaymentSuccess = async (paymentId: string, orderId: string, signature: string) => {
    setShowRazorpay(false);
    setBuying(true);
    try {
      const { paymentService } = require('../../services/paymentService');
      const verifyRes = await paymentService.verifyRazorpayPayment(
        orderId,
        paymentId,
        signature,
        passFare,
        paymentMethod,
        { name: billingName, phone: billingPhone, email: currentUser?.email || 'guest@kmt.com' }
      );

      if (verifyRes.success && verifyRes.details) {
        // 4. Activate pass and generate GST invoice
        const invoice = await verifyPaymentAndActivate(
          tempPassId,
          'pass',
          verifyRes.details,
          { name: billingName, phone: billingPhone, gstin }
        );

        if (invoice) {
          setInvoiceDetails(invoice);
          Alert.alert("Pass Activated", "Digital Pass purchased and activated successfully!");
          setShowPurchaseCard(false);
          setShowInvoiceModal(true);
        } else {
          Alert.alert("Activation Error", "Payment verified but pass activation failed.");
        }
      } else {
        Alert.alert("Verification Failed", verifyRes.error || "Payment signature mismatch.");
      }
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to verify transaction.");
    } finally {
      setBuying(false);
    }
  };

  const handlePaymentCancel = async (errorMsg?: string) => {
    setShowRazorpay(false);
    setBuying(false);

    // Log purchase failure monitoring telemetry
    const { monitoringService } = require('../../services/monitoringService');
    await monitoringService.logEvent(
      'purchase_error',
      `Payment failed/cancelled for pass amount ₹${passFare}: ${errorMsg || 'User aborted checkout'}`,
      { passType: selectedPassType, months: durationMonths, method: paymentMethod }
    );

    Alert.alert("Checkout Cancelled", errorMsg || "The transaction checkout process was cancelled.");
  };

  const handleProcessPayment = async () => {
    if (!billingName.trim() || !billingPhone.trim()) {
      Alert.alert("Billing Info Required", "Please enter cardholder/payer name and phone number.");
      return;
    }

    if (paymentMethod === 'card' && (!cardNumber || !cardExpiry || !cardCvv)) {
      Alert.alert("Payment Validation Failed", "Please fill in all credit/debit card credentials.");
      return;
    }

    if (paymentMethod === 'upi' && (!upiId || !upiId.includes('@'))) {
      Alert.alert("Payment Validation Failed", "Please enter a valid UPI ID (e.g., username@upi).");
      return;
    }

    setBuying(true);
    setShowCheckout(false);

    try {
      // 1. Create pass with status 'expired' and paymentStatus 'pending'
      const pass = await purchasePass(selectedPassType, durationMonths);

      // 2. Create Razorpay order reference
      const { paymentService } = require('../../services/paymentService');
      const orderId = await paymentService.createRazorpayOrder(passFare);

      setTempPassId(pass.passId);
      setRazorpayOrderId(orderId);
      setShowRazorpay(true);
    } catch (err: any) {
      Alert.alert("Transaction Failed", err.message || 'Payment gateway connection error.');
      setBuying(false);
    }
  };

  const headerRight = !activePass && !showPurchaseCard ? (
    <KMTButton
      title="Buy Pass"
      onPress={() => setShowPurchaseCard(true)}
      variant="primaryRed"
      style={styles.headerBtn}
    />
  ) : undefined;

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title="KMT Digital Pass"
        rightAction={headerRight}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* If user has an active pass, render it as a secure card */}
        {activePass ? (
          <View style={{ gap: Theme.Spacing.md }}>
            <KMTCard style={styles.passCard} elevation="md">
              {/* Header branding */}
              <View style={styles.passHeader}>
                <View>
                  <Text style={styles.passBrand}>KMT Pass</Text>
                  <Text style={styles.passSubBrand}>
                    Kolhapur Municipal Transport
                  </Text>
                </View>
                <View style={styles.activeBadge}>
                  <ShieldCheck size={14} color={Theme.Colors.success} />
                  <Text style={styles.activeBadgeText}>ACTIVE</Text>
                </View>
              </View>

              {/* QR Scanner Target */}
              <View style={styles.qrContainer}>
                <QRCode
                  value={activePass.passId}
                  size={160}
                  color="#000000"
                  backgroundColor="#F9FAFB"
                />
              </View>

              {/* Pass Metadata details */}
              <View style={styles.detailsBox}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Pass Type</Text>
                  <Text style={styles.detailValue}>{activePass.type} Pass</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Pass ID</Text>
                  <Text style={styles.detailValue}>{activePass.passId}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Valid Till</Text>
                  <Text style={styles.expiryValue}>{activePass.expiryDate}</Text>
                </View>
              </View>
            </KMTCard>

            {/* View invoice button */}
            {activePass.transactionId ? (
              <KMTButton
                title="View Tax Invoice"
                onPress={() => {
                  const { firestoreService } = require('../../services/firestoreService');
                  firestoreService.getDocsByQuery('invoices', 'transactionId', '==', activePass.transactionId).then((docs: any[]) => {
                    if (docs.length > 0) {
                      setInvoiceDetails(docs[0]);
                      setShowInvoiceModal(true);
                    } else {
                      Alert.alert("Invoice Not Found", "Invoice document has not been registered in Firestore yet.");
                    }
                  });
                }}
                variant="outline"
                icon={<FileText size={18} color={Theme.Colors.primaryRed} />}
                style={{ width: '100%' }}
              />
            ) : null}
          </View>
        ) : showPurchaseCard ? (
          // Purchase Form Card
          <KMTCard style={styles.purchaseCard} elevation="md">
            <Text style={styles.purchaseTitle}>Choose Pass Category</Text>

            {/* Category selection */}
            <View style={styles.selectorGrid}>
              {(['student', 'monthly', 'senior'] as PassType[]).map((type) => {
                const isSelected = selectedPassType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    onPress={() => setSelectedPassType(type)}
                    activeOpacity={0.8}
                    style={[
                      styles.selectorCard,
                      isSelected ? styles.selectorActive : styles.selectorInactive
                    ]}
                  >
                    <Text style={[styles.selectorText, isSelected ? styles.textWhite : styles.textDark]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Duration Selector */}
            <Text style={styles.sectionLabel}>Duration</Text>
            <View style={styles.selectorGrid}>
              {[1, 3, 6].map((months) => {
                const isSelected = durationMonths === months;
                return (
                  <TouchableOpacity
                    key={months}
                    onPress={() => setDurationMonths(months)}
                    activeOpacity={0.8}
                    style={[
                      styles.selectorCard,
                      isSelected ? styles.selectorActive : styles.selectorInactive
                    ]}
                  >
                    <Text style={[styles.selectorText, isSelected ? styles.textWhite : styles.textDark]}>
                      {months} {months === 1 ? 'Month' : 'Months'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Fare Summary */}
            <View style={styles.fareSummary}>
              <Text style={styles.fareLabel}>Total Price</Text>
              <Text style={styles.fareValue}>
                ₹{passFare}
              </Text>
            </View>

            {/* Actions */}
            <View style={styles.actionRow}>
              <KMTButton
                title="Cancel"
                onPress={() => setShowPurchaseCard(false)}
                variant="outline"
                style={styles.actionBtn}
              />
              
              <KMTButton
                title="Pay & Activate"
                onPress={handlePurchaseInitiate}
                loading={buying}
                variant="primaryGreen"
                style={styles.actionBtn}
              />
            </View>
          </KMTCard>
        ) : (
          // Empty State: Ask to buy
          <KMTEmptyState
            title="No Active Transit Pass"
            description="You don't have an active KMT digital pass. Save on daily fares by purchasing a student, senior, or monthly pass."
            icon={<Info size={36} color={Theme.Colors.textMuted} />}
          />
        )}
      </ScrollView>

      {/* Razorpay Checkout Simulator Modal */}
      <Modal
        visible={showCheckout}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCheckout(false)}
      >
        <View style={styles.checkoutOverlay}>
          <KMTCard style={styles.checkoutContent} elevation="lg">
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Razorpay Secure Checkout</Text>
                <Text style={styles.modalSub}>KMT Digital Pass Services</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCheckout(false)}>
                <X size={20} color={Theme.Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: Theme.Spacing.md }} showsVerticalScrollIndicator={false}>
              {/* Billing Info */}
              <View style={{ gap: Theme.Spacing.xs }}>
                <Text style={styles.inputLabel}>Billing Contact Name</Text>
                <KMTInput
                  placeholder="Cardholder/Payer Name"
                  value={billingName}
                  onChangeText={setBillingName}
                />
                <Text style={styles.inputLabel}>Billing Phone Number</Text>
                <KMTInput
                  placeholder="10-digit mobile number"
                  keyboardType="phone-pad"
                  value={billingPhone}
                  onChangeText={setBillingPhone}
                />
                <Text style={styles.inputLabel}>GSTIN (Optional)</Text>
                <KMTInput
                  placeholder="E.g. 27AAAAA1111A1Z1"
                  value={gstin}
                  onChangeText={setGstin}
                  autoCapitalize="characters"
                />
              </View>

              {/* Payment Methods selector tabs */}
              <Text style={styles.inputLabel}>Choose Payment Method</Text>
              <View style={styles.payMethodsGrid}>
                {([
                  { id: 'card', label: 'Card', icon: <CreditCard size={14} color={paymentMethod === 'card' ? '#FFF' : '#4B5563'} /> },
                  { id: 'upi', label: 'UPI', icon: <Smartphone size={14} color={paymentMethod === 'upi' ? '#FFF' : '#4B5563'} /> },
                  { id: 'netbanking', label: 'NetBank', icon: <Landmark size={14} color={paymentMethod === 'netbanking' ? '#FFF' : '#4B5563'} /> }
                ] as const).map(m => (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => setPaymentMethod(m.id)}
                    style={[
                      styles.payMethodTab,
                      paymentMethod === m.id && styles.payMethodTabActive
                    ]}
                  >
                    {m.icon}
                    <Text style={[styles.payMethodText, paymentMethod === m.id && styles.textWhite]}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Form Inputs based on payment method */}
              <View style={styles.gatewayInputBox}>
                {paymentMethod === 'card' && (
                  <View style={{ gap: 8 }}>
                    <KMTInput
                      placeholder="Card Number"
                      keyboardType="numeric"
                      maxLength={16}
                      value={cardNumber}
                      onChangeText={setCardNumber}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <KMTInput
                        placeholder="MM/YY"
                        keyboardType="numeric"
                        maxLength={5}
                        style={{ flex: 1 }}
                        value={cardExpiry}
                        onChangeText={setCardExpiry}
                      />
                      <KMTInput
                        placeholder="CVV"
                        keyboardType="numeric"
                        secureTextEntry={true}
                        maxLength={3}
                        style={{ flex: 1 }}
                        value={cardCvv}
                        onChangeText={setCardCvv}
                      />
                    </View>
                  </View>
                )}

                {paymentMethod === 'upi' && (
                  <KMTInput
                    placeholder="Enter UPI ID (e.g. username@upi)"
                    autoCapitalize="none"
                    value={upiId}
                    onChangeText={setUpiId}
                  />
                )}

                {paymentMethod === 'netbanking' && (
                  <View style={styles.netbankingSelector}>
                    {['SBI', 'HDFC', 'ICICI', 'AXIS'].map(bank => {
                      const isSelected = selectedBank === bank;
                      return (
                        <TouchableOpacity
                          key={bank}
                          onPress={() => setSelectedBank(bank)}
                          style={[styles.bankChip, isSelected && styles.bankChipActive]}
                        >
                          <Text style={[styles.bankChipText, isSelected && styles.textWhite]}>
                            {bank}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Simulator settings */}
              <View style={styles.failureSimRow}>
                <Text style={styles.failureSimLabel}>Simulate Transaction Failure</Text>
                <Switch
                  value={simulateFailure}
                  onValueChange={setSimulateFailure}
                  trackColor={{ false: '#767577', true: Theme.Colors.primaryRed }}
                />
              </View>

              {/* GST breakdown tax preview */}
              <View style={styles.taxPreview}>
                <Text style={styles.taxPreviewText}>
                  Subtotal: ₹{(passFare / 1.05).toFixed(2)} | GST (5%): ₹{(passFare - passFare / 1.05).toFixed(2)}
                </Text>
              </View>

              {/* Action Button */}
              <KMTButton
                title={`Pay Securely ₹${passFare}`}
                onPress={handleProcessPayment}
                variant="primaryGreen"
                style={{ width: '100%', marginTop: 8 }}
              />
            </ScrollView>
          </KMTCard>
        </View>
      </Modal>

      {/* GST Tax Invoice Modal */}
      <Modal
        visible={showInvoiceModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowInvoiceModal(false)}
      >
        <View style={styles.checkoutOverlay}>
          <KMTCard style={styles.invoiceModalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <FileText size={18} color={Theme.Colors.primaryRed} />
                <Text style={styles.modalTitle}>KMT TAX INVOICE</Text>
              </View>
              <TouchableOpacity onPress={() => setShowInvoiceModal(false)}>
                <X size={20} color={Theme.Colors.textMuted} />
              </TouchableOpacity>
            </View>

            {invoiceDetails && (
              <ScrollView contentContainerStyle={{ gap: 8 }} showsVerticalScrollIndicator={false}>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Invoice No:</Text>
                  <Text style={styles.invoiceVal}>{invoiceDetails.invoiceId}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Transaction Ref:</Text>
                  <Text style={styles.invoiceVal}>{invoiceDetails.transactionId}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Date:</Text>
                  <Text style={styles.invoiceVal}>{new Date(invoiceDetails.timestamp).toLocaleString()}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Billing Name:</Text>
                  <Text style={styles.invoiceVal}>{invoiceDetails.billingName}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Billing Phone:</Text>
                  <Text style={styles.invoiceVal}>{invoiceDetails.billingPhone}</Text>
                </View>
                {invoiceDetails.gstin ? (
                  <View style={styles.invoiceRow}>
                    <Text style={styles.invoiceLabel}>GSTIN:</Text>
                    <Text style={styles.invoiceVal}>{invoiceDetails.gstin}</Text>
                  </View>
                ) : null}

                <View style={styles.invoiceDivider} />

                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Item Description:</Text>
                  <Text style={styles.invoiceVal}>{invoiceDetails.itemDescription}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>Subtotal:</Text>
                  <Text style={styles.invoiceVal}>₹{invoiceDetails.subTotal}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>CGST (2.5%):</Text>
                  <Text style={styles.invoiceVal}>₹{invoiceDetails.cgstAmount}</Text>
                </View>
                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>SGST (2.5%):</Text>
                  <Text style={styles.invoiceVal}>₹{invoiceDetails.sgstAmount}</Text>
                </View>

                <View style={styles.invoiceDivider} />

                <View style={styles.invoiceRow}>
                  <Text style={styles.invoiceTotalLabel}>Grand Total (PAID):</Text>
                  <Text style={styles.invoiceTotalVal}>₹{invoiceDetails.totalAmount}</Text>
                </View>

                <KMTButton
                  title="Close Receipt"
                  onPress={() => setShowInvoiceModal(false)}
                  variant="outline"
                  style={{ width: '100%', marginTop: Theme.Spacing.md }}
                />
              </ScrollView>
            )}
          </KMTCard>
        </View>
      </Modal>

      {/* Production Razorpay Gateway WebView checkout overlay */}
      <RazorpayCheckoutView
        visible={showRazorpay}
        orderId={razorpayOrderId}
        amount={passFare}
        payerName={billingName}
        payerPhone={billingPhone}
        payerEmail={currentUser?.email || 'guest@kmt.com'}
        onSuccess={handlePaymentSuccess}
        onCancel={handlePaymentCancel}
      />
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  headerBtn: {
    paddingHorizontal: Theme.Spacing.md,
  },
  passCard: {
    padding: Theme.Spacing.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
  },
  passHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Theme.Spacing.md,
  },
  passBrand: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
    letterSpacing: 0.5,
  },
  passSubBrand: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  activeBadge: {
    backgroundColor: '#E6F4EA',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.round,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeBadgeText: {
    color: Theme.Colors.success,
    fontWeight: '900',
    fontSize: 9,
  },
  qrContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Theme.Spacing.md,
    backgroundColor: '#F9FAFB',
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    marginBottom: Theme.Spacing.md,
  },
  detailsBox: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  detailLabel: {
    fontSize: 11,
    color: Theme.Colors.textSecondary,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 11,
    color: Theme.Colors.textPrimary,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  expiryValue: {
    fontSize: 11,
    color: Theme.Colors.primaryRed,
    fontWeight: '800',
  },
  purchaseCard: {
    padding: Theme.Spacing.lg,
  },
  purchaseTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  selectorGrid: {
    flexDirection: 'row',
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  selectorCard: {
    flex: 1,
    height: 40,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorActive: {
    backgroundColor: Theme.Colors.primaryRed,
    borderColor: Theme.Colors.primaryRed,
  },
  selectorInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: Theme.Colors.border,
  },
  selectorText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textDark: {
    color: Theme.Colors.textSecondary,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.xs,
    letterSpacing: 0.5,
  },
  fareSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    padding: Theme.Spacing.md,
    borderRadius: Theme.BorderRadius.md,
    marginBottom: Theme.Spacing.lg,
  },
  fareLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
  },
  fareValue: {
    fontSize: Theme.Typography.fontSizeLg,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Theme.Spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  // Checkout Modal
  checkoutOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Theme.Spacing.lg,
  },
  checkoutContent: {
    backgroundColor: '#FFFFFF',
    padding: Theme.Spacing.lg,
    borderRadius: Theme.BorderRadius.lg,
  },
  invoiceModalContent: {
    backgroundColor: '#FFFFFF',
    padding: Theme.Spacing.lg,
    borderRadius: Theme.BorderRadius.lg,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  modalTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
  },
  modalSub: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  payMethodsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  payMethodTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    paddingVertical: Theme.Spacing.sm,
    borderRadius: Theme.BorderRadius.md,
    backgroundColor: '#F9FAFB',
  },
  payMethodTabActive: {
    backgroundColor: Theme.Colors.primaryRed,
    borderColor: Theme.Colors.primaryRed,
  },
  payMethodText: {
    fontSize: 10,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
  },
  gatewayInputBox: {
    backgroundColor: '#F9FAFB',
    padding: Theme.Spacing.md,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
  },
  netbankingSelector: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  bankChip: {
    paddingVertical: Theme.Spacing.xs,
    paddingHorizontal: Theme.Spacing.sm,
    borderRadius: Theme.BorderRadius.sm,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
    backgroundColor: '#FFFFFF',
  },
  bankChipActive: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: Theme.Colors.primaryGreen,
  },
  bankChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
  },
  failureSimRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  failureSimLabel: {
    fontSize: 10,
    color: Theme.Colors.primaryRed,
    fontWeight: '700',
  },
  taxPreview: {
    alignItems: 'center',
    paddingTop: 4,
  },
  taxPreviewText: {
    fontSize: 9,
    fontWeight: '600',
    color: Theme.Colors.textMuted,
  },
  // Invoice items
  invoiceDivider: {
    height: 1,
    backgroundColor: '#CFD8DC',
    marginVertical: Theme.Spacing.sm,
    borderStyle: 'dashed',
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  invoiceLabel: {
    fontSize: 10,
    color: Theme.Colors.textSecondary,
    fontWeight: '600',
  },
  invoiceVal: {
    fontSize: 10,
    color: Theme.Colors.textPrimary,
    fontWeight: '700',
  },
  invoiceTotalLabel: {
    fontSize: 11,
    color: Theme.Colors.textPrimary,
    fontWeight: '800',
  },
  invoiceTotalVal: {
    fontSize: 11,
    color: Theme.Colors.primaryGreen,
    fontWeight: '900',
  },
});
