import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, Switch } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { CreditCard, CheckCircle2, X, FileText, Landmark, Smartphone } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTInput } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { fareEngine } from '../../services/fareEngine';
import RazorpayCheckoutView from '../../components/RazorpayCheckoutView';

export default function TicketPurchaseScreen({ route: paramRoute, navigation }: any) {
  const { routes, stops, bookTicket, verifyPaymentAndActivate, currentUser } = useAppStore();
  const [selectedRouteId, setSelectedRouteId] = useState<string>('route_10a');
  const [sourceStopId, setSourceStopId] = useState<string>('');
  const [destStopId, setDestStopId] = useState<string>('');
  const [fare, setFare] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  
  // Passenger category state
  const [passengerType, setPassengerType] = useState<'regular' | 'student' | 'senior'>('regular');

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
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [razorpayOrderId, setRazorpayOrderId] = useState('');
  const [tempTicketId, setTempTicketId] = useState('');
  
  // Generated Tax Invoice details
  const [invoiceDetails, setInvoiceDetails] = useState<any>(null);

  const selectedRoute = routes.find(r => r.routeId === selectedRouteId) || routes[0];

  // Pre-load billing info from currentUser profile
  useEffect(() => {
    if (currentUser) {
      setBillingName(currentUser.name || '');
      setBillingPhone(currentUser.phone || '');
    }
  }, [currentUser]);

  // Load params if navigated from route planner
  useEffect(() => {
    if (routes.length === 0 || !selectedRoute) return;
    const params = paramRoute?.params;
    if (params?.routeId) {
      setSelectedRouteId(params.routeId);
      const r = routes.find(x => x.routeId === params.routeId) || routes[0];
      if (r) {
        const srcStop = stops.find(s => s.name === params.source);
        const dstStop = stops.find(s => s.name === params.destination);
        
        setSourceStopId(srcStop?.stopId || r.stops?.[0] || '');
        setDestStopId(dstStop?.stopId || r.stops?.[r.stops.length - 1] || '');
        if (params.passengerType) {
          setPassengerType(params.passengerType);
        }
      }
    } else {
      setSourceStopId(selectedRoute.stops?.[0] || '');
      setDestStopId(selectedRoute.stops?.[selectedRoute.stops.length - 1] || '');
    }
  }, [paramRoute, selectedRouteId, routes, selectedRoute, stops]);

  // Recalculate fare when inputs change using fareEngine
  useEffect(() => {
    if (!selectedRoute || !selectedRoute.stops || !sourceStopId || !destStopId || sourceStopId === destStopId) return;
    const calculatedFare = fareEngine.calculateTicketFare(selectedRoute, sourceStopId, destStopId, passengerType);
    setFare(calculatedFare);
  }, [sourceStopId, destStopId, selectedRouteId, selectedRoute, passengerType]);

  const handleRouteSelect = (routeId: string) => {
    setSelectedRouteId(routeId);
    const r = routes.find(x => x.routeId === routeId);
    if (r) {
      setSourceStopId(r.stops?.[0] || '');
      setDestStopId(r.stops?.[r.stops.length - 1] || '');
    }
  };

  const handleBuyInitiate = () => {
    if (sourceStopId === destStopId) {
      Alert.alert("Validation Error", "Source and Destination stops cannot be the same");
      return;
    }
    // Launch Razorpay Checkout Simulator Modal
    setShowCheckout(true);
  };

  const handlePaymentSuccess = async (paymentId: string, orderId: string, signature: string) => {
    setShowRazorpay(false);
    setLoading(true);
    try {
      const { paymentService } = require('../../services/paymentService');
      const verifyRes = await paymentService.verifyRazorpayPayment(
        orderId,
        paymentId,
        signature,
        fare,
        paymentMethod,
        { name: billingName, phone: billingPhone, email: currentUser?.email || 'guest@kmt.com' }
      );

      if (verifyRes.success && verifyRes.details) {
        // 4. Activate ticket, generate GST invoice
        const invoice = await verifyPaymentAndActivate(
          tempTicketId,
          'ticket',
          verifyRes.details,
          { name: billingName, phone: billingPhone, gstin }
        );

        if (invoice) {
          setInvoiceDetails(invoice);
          setBookingSuccess(true);
        } else {
          Alert.alert("Activation Error", "Payment verified but ticket activation failed. Contact KMT support.");
        }
      } else {
        Alert.alert("Verification Failed", verifyRes.error || "Payment signature mismatch.");
      }
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to verify transaction.");
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentCancel = async (errorMsg?: string) => {
    setShowRazorpay(false);
    setLoading(false);
    
    // Log purchase failure monitoring telemetry
    const { monitoringService } = require('../../services/monitoringService');
    await monitoringService.logEvent(
      'purchase_error',
      `Payment failed/cancelled for ticket amount ₹${fare}: ${errorMsg || 'User aborted checkout'}`,
      { routeId: selectedRouteId, fare, method: paymentMethod }
    );
    
    Alert.alert("Checkout Cancelled", errorMsg || "The transaction checkout process was cancelled.");
  };

  const handleProcessPayment = async () => {
    if (!billingName.trim() || !billingPhone.trim()) {
      Alert.alert("Billing Info Required", "Please enter cardholder/payer name and phone.");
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

    setLoading(true);
    setShowCheckout(false);

    try {
      const srcName = stops.find(s => s.stopId === sourceStopId)?.name || 'Source';
      const dstName = stops.find(s => s.stopId === destStopId)?.name || 'Destination';

      // 1. Book draft ticket in Firestore (sets paymentStatus: 'pending')
      const ticket = await bookTicket(selectedRouteId, srcName, dstName, fare);

      // 2. Create Razorpay order reference
      const { paymentService } = require('../../services/paymentService');
      const orderId = await paymentService.createRazorpayOrder(fare);

      setTempTicketId(ticket.ticketId);
      setRazorpayOrderId(orderId);
      setShowRazorpay(true);
    } catch (err: any) {
      Alert.alert("Transaction Failed", err.message || 'Payment gateway connection error.');
    } finally {
      setLoading(false);
    }
  };

  const getStopName = (stopId: string) => {
    return stops.find(s => s.stopId === stopId)?.name || '';
  };

  if (bookingSuccess && invoiceDetails) {
    return (
      <SafeContainer bg="#FFFFFF">
        <ScrollView contentContainerStyle={styles.successScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.successHeaderCard}>
            <CheckCircle2 size={64} color={Theme.Colors.success} style={styles.successIcon} />
            <Text style={styles.successTitle}>Payment Successful!</Text>
            <Text style={styles.successDesc}>
              Your QR Ticket is active. The tax invoice has been generated.
            </Text>
          </View>

          {/* Tax Invoice Digital Receipt */}
          <KMTCard style={styles.invoiceCard} elevation="sm">
            <View style={styles.invoiceHeader}>
              <FileText size={18} color={Theme.Colors.primaryRed} />
              <Text style={styles.invoiceTitle}>TAX INVOICE (GST Compliant)</Text>
            </View>
            
            <View style={styles.invoiceDivider} />

            <View style={styles.invoiceRow}>
              <Text style={styles.invoiceLabel}>Invoice No:</Text>
              <Text style={styles.invoiceVal}>{invoiceDetails.invoiceId}</Text>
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
              <Text style={[styles.invoiceVal, { maxWidth: '60%', textAlign: 'right' }]}>
                {invoiceDetails.itemDescription}
              </Text>
            </View>
            <View style={styles.invoiceRow}>
              <Text style={styles.invoiceLabel}>Subtotal (Base fare):</Text>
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

            <View style={[styles.invoiceRow, { marginTop: 4 }]}>
              <Text style={styles.invoiceTotalLabel}>Total Paid:</Text>
              <Text style={styles.invoiceTotalVal}>₹{invoiceDetails.totalAmount}</Text>
            </View>
          </KMTCard>

          <View style={styles.btnRow}>
            <KMTButton
              title="View Ticket QR"
              onPress={() => {
                setBookingSuccess(false);
                navigation.navigate('HistoryTab');
              }}
              variant="primaryGreen"
              style={styles.successBtn}
            />
            <KMTButton
              title="Back to Home"
              onPress={() => {
                setBookingSuccess(false);
                navigation.navigate('PassengerHome');
              }}
              variant="outline"
              style={styles.successBtn}
            />
          </View>
        </ScrollView>
      </SafeContainer>
    );
  }

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title="QR Ticket Purchase"
        showBack={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Route Selector */}
        <Text style={styles.sectionLabel}>Select Bus Route</Text>
        <View style={styles.routeGrid}>
          {routes.map(r => {
            const isSelected = selectedRouteId === r.routeId;
            return (
              <TouchableOpacity
                key={r.routeId}
                onPress={() => handleRouteSelect(r.routeId)}
                activeOpacity={0.8}
                style={[
                  styles.routeCard,
                  isSelected ? styles.routeCardActive : styles.routeCardInactive
                ]}
              >
                <Text style={[styles.routeText, isSelected ? styles.textWhite : styles.textDark]}>
                  Bus {r.routeNumber}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Boarding & Alighting Stops */}
        <KMTCard style={styles.stopsCard} elevation="sm">
          <Text style={styles.label}>Boarding Stop</Text>
          <View style={styles.listContainer}>
            <ScrollView style={{ maxHeight: 110 }} nestedScrollEnabled={true}>
              {selectedRoute.stops.map(id => {
                const isSelected = sourceStopId === id;
                return (
                  <TouchableOpacity
                    key={id}
                    onPress={() => setSourceStopId(id)}
                    activeOpacity={0.7}
                    style={[
                      styles.listItem,
                      isSelected && styles.listItemActive
                    ]}
                  >
                    <Text style={[styles.listItemText, isSelected && styles.listItemTextActive]}>
                      {getStopName(id)}
                    </Text>
                    {isSelected && <View style={styles.listDot} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Destination Stop Picker */}
          <Text style={[styles.label, { marginTop: Theme.Spacing.md }]}>Alighting Stop</Text>
          <View style={styles.listContainer}>
            <ScrollView style={{ maxHeight: 110 }} nestedScrollEnabled={true}>
              {selectedRoute.stops.map(id => {
                const isSelected = destStopId === id;
                return (
                  <TouchableOpacity
                    key={id}
                    onPress={() => setDestStopId(id)}
                    activeOpacity={0.7}
                    style={[
                      styles.listItem,
                      isSelected && styles.listItemActive
                    ]}
                  >
                    <Text style={[styles.listItemText, isSelected && styles.listItemTextActive]}>
                      {getStopName(id)}
                    </Text>
                    {isSelected && <View style={styles.listDot} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </KMTCard>

        {/* Passenger Fare Category */}
        <Text style={styles.sectionLabel}>Passenger Discount Type</Text>
        <View style={styles.segmentedContainer}>
          {(['regular', 'student', 'senior'] as const).map(type => (
            <TouchableOpacity
              key={type}
              onPress={() => setPassengerType(type)}
              style={[
                styles.segmentBtn,
                passengerType === type ? styles.segmentBtnActive : styles.segmentBtnInactive
              ]}
            >
              <Text style={[
                styles.segmentBtnText,
                passengerType === type ? styles.textWhite : styles.textSecondary
              ]}>
                {type.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment Summary */}
        <KMTCard style={styles.paymentCard} elevation="sm">
          <Text style={styles.paymentCardTitle}>Fare Summary</Text>
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Single Trip Ticket</Text>
            <Text style={styles.paymentValue}>₹{fare}</Text>
          </View>
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Category Discount</Text>
            <Text style={styles.paymentValue}>
              {passengerType === 'student' ? '50%' : passengerType === 'senior' ? '40%' : 'None'}
            </Text>
          </View>
          <View style={[styles.paymentRow, styles.paymentTotalRow]}>
            <Text style={styles.paymentTotalLabel}>Total Amount</Text>
            <Text style={styles.paymentTotalValue}>₹{fare}</Text>
          </View>
        </KMTCard>

        {/* Buy Button */}
        <KMTButton
          title={`Pay ₹${fare} & Generate QR`}
          onPress={handleBuyInitiate}
          loading={loading}
          variant="primaryRed"
          icon={<CreditCard size={18} color="#FFFFFF" />}
          style={styles.buyBtn}
        />
      </ScrollView>

      {/* Razorpay Checkout Simulator Modal */}
      <Modal
        visible={showCheckout}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCheckout(false)}
      >
        <View style={styles.modalOverlay}>
          <KMTCard style={styles.modalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Razorpay Secure Checkout</Text>
                <Text style={styles.modalSub}>KMT Transport Services Ltd</Text>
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
                <Text style={styles.failureSimLabel}>Simulate Transaction Timeout/Failure</Text>
                <Switch
                  value={simulateFailure}
                  onValueChange={setSimulateFailure}
                  trackColor={{ false: '#767577', true: Theme.Colors.primaryRed }}
                />
              </View>

              {/* GST breakdown tax preview */}
              <View style={styles.taxPreview}>
                <Text style={styles.taxPreviewText}>
                  Subtotal: ₹{(fare / 1.05).toFixed(2)} | GST (5%): ₹{(fare - fare / 1.05).toFixed(2)}
                </Text>
              </View>

              {/* Action Button */}
              <KMTButton
                title={`Pay Securely ₹${fare}`}
                onPress={handleProcessPayment}
                variant="primaryGreen"
                style={{ width: '100%', marginTop: 8 }}
              />
            </ScrollView>
          </KMTCard>
        </View>
      </Modal>

      {/* Production Razorpay Gateway WebView checkout overlay */}
      <RazorpayCheckoutView
        visible={showRazorpay}
        orderId={razorpayOrderId}
        amount={fare}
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
  sectionLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  routeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  routeCard: {
    paddingVertical: Theme.Spacing.sm,
    paddingHorizontal: Theme.Spacing.md,
    borderRadius: Theme.BorderRadius.round,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeCardActive: {
    backgroundColor: Theme.Colors.primaryRed,
    borderColor: Theme.Colors.primaryRed,
  },
  routeCardInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: Theme.Colors.border,
  },
  routeText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textDark: {
    color: Theme.Colors.textPrimary,
  },
  textSecondary: {
    color: Theme.Colors.textSecondary,
  },
  stopsCard: {
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  listContainer: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
    borderWidth: 1.5,
    borderRadius: Theme.BorderRadius.md,
    overflow: 'hidden',
  },
  listItem: {
    padding: Theme.Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listItemActive: {
    backgroundColor: '#FFF5F5',
  },
  listItemText: {
    fontSize: 11,
    fontWeight: '600',
    color: Theme.Colors.textSecondary,
  },
  listItemTextActive: {
    color: Theme.Colors.primaryRed,
    fontWeight: '800',
  },
  listDot: {
    width: 6,
    height: 6,
    backgroundColor: Theme.Colors.primaryRed,
    borderRadius: 3,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#ECEFF1',
    borderRadius: Theme.BorderRadius.md,
    padding: 2,
    marginBottom: Theme.Spacing.md,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: Theme.Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Theme.BorderRadius.sm,
  },
  segmentBtnActive: {
    backgroundColor: Theme.Colors.primaryRed,
  },
  segmentBtnInactive: {
    backgroundColor: 'transparent',
  },
  segmentBtnText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  paymentCard: {
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
    gap: 8,
  },
  paymentCardTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: 4,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  paymentLabel: {
    fontSize: 11,
    color: Theme.Colors.textSecondary,
    fontWeight: '600',
  },
  paymentValue: {
    fontSize: 11,
    color: Theme.Colors.textPrimary,
    fontWeight: '700',
  },
  paymentTotalRow: {
    borderTopWidth: 1,
    borderTopColor: Theme.Colors.border,
    paddingTop: Theme.Spacing.sm,
    marginTop: 4,
  },
  paymentTotalLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  paymentTotalValue: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.primaryRed,
    fontWeight: '900',
  },
  buyBtn: {
    width: '100%',
  },
  successScroll: {
    padding: Theme.Spacing.lg,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    flexGrow: 1,
    justifyContent: 'center',
  },
  successHeaderCard: {
    alignItems: 'center',
    marginBottom: Theme.Spacing.lg,
  },
  successIcon: {
    marginBottom: Theme.Spacing.sm,
  },
  successTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.success,
    textAlign: 'center',
  },
  successDesc: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: Theme.Spacing.sm,
    lineHeight: 18,
  },
  invoiceCard: {
    width: '100%',
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
    borderWidth: 1.5,
    borderColor: '#ECEFF1',
    backgroundColor: '#F9FAFB',
  },
  invoiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.Spacing.xs,
  },
  invoiceTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    letterSpacing: 0.5,
  },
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
  btnRow: {
    width: '100%',
    gap: Theme.Spacing.sm,
  },
  successBtn: {
    width: '100%',
  },
  // Modal Overlay
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Theme.Spacing.lg,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    padding: Theme.Spacing.lg,
    borderRadius: Theme.BorderRadius.lg,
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
});
