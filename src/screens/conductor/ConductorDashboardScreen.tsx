import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Modal, Alert } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { CameraView } from 'expo-camera';
import { Scan, Users, LogOut, CheckCircle, AlertTriangle, ShieldCheck, Keyboard, FileText, AlertCircle, RefreshCw, X } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTInput } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { permissionManager, PermissionStatus } from '../../services/permissionManager';
import { PermissionEducationModal } from '../../components/PermissionEducationModal';
import { fareEngine } from '../../services/fareEngine';

export default function ConductorDashboardScreen({ navigation }: any) {
  const { 
    currentUser, 
    logoutUser, 
    tickets, 
    passes, 
    routes,
    stops,
    verifyTicketQr, 
    verifyPassQr, 
    trips, 
    updateTripPassengers,
    sellOnboardTicketDirect,
    reportIncident
  } = useAppStore();

  const [scanned, setScanned] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<{ success: boolean; title: string; message: string; data?: any } | null>(null);
  const [showCamera, setShowCamera] = useState(false);

  const [showEducationModal, setShowEducationModal] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('undetermined');

  // Modals visibility
  const [showOnboardTicketModal, setShowOnboardTicketModal] = useState(false);
  const [showIncidentModal, setShowIncidentModal] = useState(false);

  // Onboard ticket form states
  const [selectedDestStopId, setSelectedDestStopId] = useState('');
  const [passengerType, setPassengerType] = useState<'regular' | 'student' | 'senior'>('regular');
  const [computedFare, setComputedFare] = useState(0);

  // Incident form states
  const [incidentText, setIncidentText] = useState('');

  const activeTrip = trips.find(t => t.status === 'active');
  const activeRoute = activeTrip ? routes.find(r => r.routeId === activeTrip.routeId) : null;

  // Recalculate onboard fare when destination stop or passenger type changes
  useEffect(() => {
    if (activeRoute && selectedDestStopId) {
      const firstStopId = activeRoute.stops[0];
      const fareVal = fareEngine.calculateTicketFare(activeRoute, firstStopId, selectedDestStopId, passengerType);
      setComputedFare(fareVal);
    }
  }, [selectedDestStopId, passengerType, activeRoute]);

  useEffect(() => {
    if (activeRoute && activeRoute.stops.length > 1 && !selectedDestStopId) {
      setSelectedDestStopId(activeRoute.stops[activeRoute.stops.length - 1]);
    }
  }, [activeRoute]);

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    setScanned(true);
    setShowCamera(false);
    await processScanCode(data);
  };

  const handleManualSubmit = async () => {
    if (!manualCode) return;
    await processScanCode(manualCode.trim());
  };

  const processScanCode = async (code: string) => {
    setLoading(true);
    setScanResult(null);

    // Simulate database lookup delay
    setTimeout(async () => {
      try {
        if (code.startsWith('tkt_')) {
          const res = await verifyTicketQr(code);
          setScanResult({
            success: res.success,
            title: res.success ? 'Ticket Verified' : 'Verification Failed',
            message: res.message,
            data: res.ticket
          });
        } else if (code.startsWith('pass_')) {
          const res = await verifyPassQr(code);
          setScanResult({
            success: res.success,
            title: res.success ? 'Pass Verified' : 'Verification Failed',
            message: res.message,
            data: res.pass
          });
        } else {
          setScanResult({
            success: false,
            title: 'Invalid Code',
            message: 'Scanned barcode is not a recognized KMT ticket or pass format.'
          });
        }
      } catch (err: any) {
        setScanResult({
          success: false,
          title: 'System Error',
          message: err.message || 'System failed to process code'
        });
      } finally {
        setLoading(false);
      }
    }, 1000);
  };

  const triggerCamera = async () => {
    const status = await permissionManager.checkPermission('camera');
    setPermissionStatus(status);
    
    if (status === 'granted') {
      setScanned(false);
      setShowCamera(true);
    } else {
      setShowEducationModal(true);
    }
  };

  const handleConfirmPermission = async () => {
    setShowEducationModal(false);
    const status = await permissionManager.requestPermission('camera');
    setPermissionStatus(status);
    if (status === 'granted') {
      setScanned(false);
      setShowCamera(true);
    } else {
      Alert.alert("Permission Declined", "Camera permission denied. You can verify passenger tickets manually using the input below.");
    }
  };

  const handleOpenSettings = async () => {
    setShowEducationModal(false);
    await permissionManager.openSettings();
  };

  // Onboard cash ticket sale
  const handleSellTicket = async () => {
    if (!activeTrip || !activeRoute) {
      Alert.alert("Operation Blocked", "Cannot sell onboard tickets without an active route duty trip running.");
      return;
    }
    if (!selectedDestStopId) {
      Alert.alert("Validation Error", "Please select a destination stop.");
      return;
    }

    setLoading(true);
    setShowOnboardTicketModal(false);

    try {
      const srcStopName = stops.find(s => s.stopId === activeRoute.stops[0])?.name || 'Central Bus Stand (CBS)';
      const destStopName = stops.find(s => s.stopId === selectedDestStopId)?.name || 'Destination';
      
      const ticket = await sellOnboardTicketDirect(
        activeRoute.routeId,
        srcStopName,
        destStopName,
        computedFare,
        passengerType
      );
      setLoading(false);
      Alert.alert("Ticket Issued", `Successfully issued Onboard Cash Ticket! ID: ${ticket.ticketId}. Price: ₹${computedFare}`);
    } catch (e: any) {
      setLoading(false);
      Alert.alert("Issue Failed", e.message || "Failed to sell onboard ticket.");
    }
  };

  // Report Incident
  const handleReportIncident = async () => {
    if (!activeTrip) return;
    if (!incidentText.trim()) {
      Alert.alert("Validation Error", "Please describe the active transit incident.");
      return;
    }

    setLoading(true);
    setShowIncidentModal(false);

    const success = await reportIncident(activeTrip.tripId, incidentText);
    setLoading(false);
    setIncidentText('');

    if (success) {
      Alert.alert("Incident Logged", "The incident was submitted. Delay notifications were broadcasted to passengers.");
    } else {
      Alert.alert("Error", "Failed to log incident.");
    }
  };

  const headerRight = (
    <TouchableOpacity 
      onPress={logoutUser}
      activeOpacity={0.7}
      style={styles.logoutBtn}
    >
      <LogOut size={20} color={Theme.Colors.primaryRed} />
    </TouchableOpacity>
  );

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title={currentUser?.name || 'KMT Conductor'}
        subtitle="Conductor Portal"
        showLogo={true}
        rightAction={headerRight}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Active Bus Stats Bar */}
        {activeTrip ? (
          <View style={styles.activeTripCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTripLabel}>Active Bus Duty</Text>
              <Text style={styles.activeTripValue}>
                Bus {trips.find(t => t.tripId === activeTrip.tripId)?.busId.toUpperCase()}
              </Text>
              <Text style={styles.activeRouteText}>
                Route {activeRoute?.routeNumber || 'N/A'} • {activeRoute?.source.split(' ')[0]} to {activeRoute?.destination.split(' ')[0]}
              </Text>
            </View>
            <View style={styles.activeRightCol}>
              <View style={styles.passengerCountCol}>
                <Text style={styles.passengerCountText}>{activeTrip.passengerCount}</Text>
                <Text style={styles.passengerCountLabel}>Aboard</Text>
              </View>
              {/* Manual adjustments */}
              <View style={styles.adjustRow}>
                <TouchableOpacity
                  onPress={() => updateTripPassengers(activeTrip.tripId, -1)}
                  style={styles.adjustBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.adjustBtnText}>-1</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => updateTripPassengers(activeTrip.tripId, 1)}
                  style={styles.adjustBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.adjustBtnText}>+1</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.warningBanner}>
            <Text style={styles.warningTitle}>NO ACTIVE VEHICLE DUTY</Text>
            <Text style={styles.warningText}>
              Warning: There are no active trip duties running on this bus terminal. Tap "Driver" in Profile to start a trip first.
            </Text>
          </View>
        )}

        {/* Real-time Scanner Card */}
        {showCamera ? (
          <View style={styles.cameraContainer}>
            <CameraView
              style={StyleSheet.absoluteFill}
              onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
            />
            <TouchableOpacity 
              onPress={() => setShowCamera(false)}
              style={styles.closeCameraBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.closeCameraText}>Close Camera</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={triggerCamera}
            activeOpacity={0.9}
            style={styles.scanTriggerCard}
          >
            <View style={styles.scanIconContainer}>
              <Scan size={32} color={Theme.Colors.primaryRed} />
            </View>
            <Text style={styles.scanTriggerTitle}>Launch QR Camera Scanner</Text>
            <Text style={styles.scanTriggerSubtitle}>
              Supports scanning passenger mobile tickets and digital cards
            </Text>
          </TouchableOpacity>
        )}

        {/* Conductor Onboard Tasks */}
        <View style={styles.onboardControlsGrid}>
          <KMTCard 
            onPress={() => activeTrip ? setShowOnboardTicketModal(true) : Alert.alert("On Duty Required", "Start a driver trip first.")}
            style={styles.controlCard}
            elevation="sm"
          >
            <Users size={20} color={Theme.Colors.primaryGreen} />
            <Text style={styles.controlCardTitle}>Issue Cash Ticket</Text>
            <Text style={styles.controlCardDesc}>Sell ticket to cash passenger</Text>
          </KMTCard>

          <KMTCard 
            onPress={() => activeTrip ? setShowIncidentModal(true) : Alert.alert("On Duty Required", "Start a driver trip first.")}
            style={styles.controlCard}
            elevation="sm"
          >
            <AlertCircle size={20} color={Theme.Colors.primaryRed} />
            <Text style={styles.controlCardTitle}>Report Incident</Text>
            <Text style={styles.controlCardDesc}>Report delays, traffic, blockages</Text>
          </KMTCard>
        </View>

        {/* Scan Results Card */}
        {loading && (
          <KMTCard style={styles.loadingCard}>
            <ActivityIndicator color={Theme.Colors.primaryRed} size="large" />
            <Text style={styles.loadingText}>Verifying ticket details...</Text>
          </KMTCard>
        )}

        {scanResult && !loading && (
          <View style={[
            styles.resultCard,
            {
              backgroundColor: scanResult.success ? '#F0FDF4' : '#FEF2F2',
              borderColor: scanResult.success ? '#DCFCE7' : '#FEE2E2',
            }
          ]}>
            <View style={styles.resultIconContainer}>
              {scanResult.success ? (
                <CheckCircle size={24} color="#22C55E" />
              ) : (
                <AlertTriangle size={24} color={Theme.Colors.primaryRed} />
              )}
            </View>
            <View style={styles.resultContent}>
              <Text style={[
                styles.resultTitle,
                { color: scanResult.success ? '#15803D' : '#B91C1C' }
              ]}>
                {scanResult.title}
              </Text>
              <Text style={[
                styles.resultMessage,
                { color: scanResult.success ? '#166534' : '#991B1B' }
              ]}>
                {scanResult.message}
              </Text>
              {scanResult.data && (
                <View style={styles.resultDetailsBox}>
                  <Text style={styles.detailsLabel}>Details:</Text>
                  {scanResult.data.ticketId ? (
                    <>
                      <Text style={styles.detailsText}>{scanResult.data.sourceStop} → {scanResult.data.destinationStop}</Text>
                      <Text style={styles.detailsSubtext}>Price Paid: ₹{scanResult.data.fare}</Text>
                      <Text style={styles.detailsSubtext}>Status: {scanResult.data.status.toUpperCase()}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.detailsText}>Type: {scanResult.data.type.toUpperCase()}</Text>
                      <Text style={styles.detailsSubtext}>Expires: {scanResult.data.expiryDate}</Text>
                      <Text style={styles.detailsSubtext}>Status: {scanResult.data.status.toUpperCase()}</Text>
                    </>
                  )}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Sandbox Manual Verification Input */}
        <KMTCard style={styles.manualCard} elevation="sm">
          <View style={styles.manualHeader}>
            <Keyboard size={18} color={Theme.Colors.primaryRed} />
            <Text style={styles.manualTitle}>Manual Verification Input</Text>
          </View>
          <View style={styles.manualRow}>
            <TextInput
              placeholder="Enter Ticket / Pass ID manually"
              placeholderTextColor={Theme.Colors.textMuted}
              value={manualCode}
              onChangeText={setManualCode}
              style={styles.manualInput}
            />
            <TouchableOpacity
              onPress={handleManualSubmit}
              style={styles.verifyBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.verifyBtnText}>Verify</Text>
            </TouchableOpacity>
          </View>
        </KMTCard>

        {/* Sandbox Simulation List */}
        <Text style={styles.sandboxTitle}>Sandbox Passenger Code List</Text>
        <Text style={styles.sandboxSubtitle}>
          Since you are testing, you can tap any purchased passenger item below to immediately simulate scanner code input.
        </Text>

        <View style={styles.sandboxList}>
          {tickets.slice(0, 3).map((t) => (
            <TouchableOpacity
              key={t.ticketId}
              onPress={() => {
                setManualCode(t.ticketId);
                processScanCode(t.ticketId);
              }}
              style={styles.sandboxItem}
              activeOpacity={0.7}
            >
              <View>
                <Text style={styles.sandboxItemText}>Ticket: {t.sourceStop.split(' ')[0]} → {t.destinationStop.split(' ')[0]}</Text>
                <Text style={styles.sandboxItemSubtext}>ID: {t.ticketId} • Status: {t.status}</Text>
              </View>
              <View style={styles.simulateBadge}>
                <Text style={styles.simulateText}>SIMULATE</Text>
              </View>
            </TouchableOpacity>
          ))}

          {passes.slice(0, 2).map((p) => (
            <TouchableOpacity
              key={p.passId}
              onPress={() => {
                setManualCode(p.passId);
                processScanCode(p.passId);
              }}
              style={styles.sandboxItem}
              activeOpacity={0.7}
            >
              <View>
                <Text style={styles.sandboxItemText}>{p.type.toUpperCase()} Digital Pass</Text>
                <Text style={styles.sandboxItemSubtext}>ID: {p.passId} • Status: {p.status}</Text>
              </View>
              <View style={styles.simulateBadge}>
                <Text style={styles.simulateText}>SIMULATE</Text>
              </View>
            </TouchableOpacity>
          ))}

          {tickets.length === 0 && passes.length === 0 && (
            <View style={styles.emptySandbox}>
              <Text style={styles.emptySandboxText}>No passenger tickets or passes generated yet.</Text>
              <Text style={styles.emptySandboxSubtext}>
                Go to "Passenger" tab, book a ticket or buy a pass, and then swap back here to scan.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Onboard Ticket Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showOnboardTicketModal}
        onRequestClose={() => setShowOnboardTicketModal(false)}
      >
        <View style={styles.modalOverlay}>
          <KMTCard style={styles.modalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Issue Onboard Ticket</Text>
              <TouchableOpacity onPress={() => setShowOnboardTicketModal(false)}>
                <X size={20} color={Theme.Colors.textMuted} />
              </TouchableOpacity>
            </View>

            {activeRoute && (
              <View style={styles.modalBody}>
                <Text style={styles.modalLabel}>Boarding Stop (Source)</Text>
                <View style={styles.disabledInputBox}>
                  <Text style={styles.disabledInputText}>{activeRoute.source}</Text>
                </View>

                <Text style={styles.modalLabel}>Destination Stop</Text>
                <View style={styles.pickerDropdownContainer}>
                  <ScrollView style={{ maxHeight: 120 }}>
                    {activeRoute.stops.slice(1).map(stopId => {
                      const stopName = stops.find(s => s.stopId === stopId)?.name || stopId;
                      const isSelected = selectedDestStopId === stopId;
                      return (
                        <TouchableOpacity
                          key={stopId}
                          onPress={() => setSelectedDestStopId(stopId)}
                          style={[
                            styles.dropdownSelectionItem,
                            isSelected && styles.dropdownSelectionItemActive
                          ]}
                        >
                          <Text style={[
                            styles.dropdownSelectionItemText,
                            isSelected && styles.dropdownSelectionItemTextActive
                          ]}>
                            {stopName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <Text style={styles.modalLabel}>Passenger Type</Text>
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

                <View style={styles.fareSummaryBox}>
                  <Text style={styles.fareSummaryLabel}>Calculated Cash Fare:</Text>
                  <Text style={styles.fareSummaryValue}>₹{computedFare}</Text>
                </View>

                <KMTButton
                  title="Collect Cash & Issue Ticket"
                  onPress={handleSellTicket}
                  loading={loading}
                  variant="primaryGreen"
                  style={styles.modalSubmitBtn}
                />
              </View>
            )}
          </KMTCard>
        </View>
      </Modal>

      {/* Incident Reporting Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showIncidentModal}
        onRequestClose={() => setShowIncidentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <KMTCard style={styles.modalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Report Incident / Alert</Text>
              <TouchableOpacity onPress={() => setShowIncidentModal(false)}>
                <X size={20} color={Theme.Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalLabel}>Describe incident / delay details</Text>
              <TextInput
                placeholder="E.g. Bus delayed by 15 mins due to heavy parade traffic near Shivaji Chowk."
                placeholderTextColor={Theme.Colors.textMuted}
                value={incidentText}
                onChangeText={setIncidentText}
                multiline={true}
                numberOfLines={3}
                style={styles.textInputArea}
              />

              <KMTButton
                title="Publish Incident Alert"
                onPress={handleReportIncident}
                loading={loading}
                variant="primaryRed"
                style={styles.modalSubmitBtn}
              />
            </View>
          </KMTCard>
        </View>
      </Modal>

      {loading && !showOnboardTicketModal && !showIncidentModal && (
        <View style={styles.globalLoader}>
          <ActivityIndicator size="large" color={Theme.Colors.primaryGreen} />
        </View>
      )}
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  logoutBtn: {
    padding: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: Theme.BorderRadius.round,
  },
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  activeTripCard: {
    backgroundColor: Theme.Colors.primaryRed,
    borderRadius: Theme.BorderRadius.lg,
    padding: Theme.Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  activeTripLabel: {
    color: '#FFF5F5',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  activeTripValue: {
    color: '#FFFFFF',
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
    marginTop: 2,
  },
  activeRouteText: {
    color: '#FFF5F5',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  activeRightCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  passengerCountCol: {
    alignItems: 'flex-end',
    marginRight: Theme.Spacing.md,
  },
  passengerCountText: {
    color: '#FFFFFF',
    fontSize: Theme.Typography.fontSizeLg,
    fontWeight: '900',
    lineHeight: 24,
  },
  passengerCountLabel: {
    color: '#FFF5F5',
    fontSize: 8,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  adjustRow: {
    flexDirection: 'row',
    gap: 6,
  },
  adjustBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 6,
    borderRadius: Theme.BorderRadius.sm,
  },
  adjustBtnText: {
    color: '#FFFFFF',
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  warningBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.lg,
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
  },
  warningTitle: {
    color: '#B45309',
    fontWeight: '800',
    fontSize: 11,
    textTransform: 'uppercase',
  },
  warningText: {
    color: '#D97706',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  cameraContainer: {
    backgroundColor: '#000000',
    borderRadius: Theme.BorderRadius.lg,
    overflow: 'hidden',
    height: 280,
    marginBottom: Theme.Spacing.md,
    position: 'relative',
  },
  closeCameraBtn: {
    position: 'absolute',
    bottom: Theme.Spacing.md,
    right: Theme.Spacing.md,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: Theme.Spacing.md,
    paddingVertical: 8,
    borderRadius: Theme.BorderRadius.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  closeCameraText: {
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: Theme.Typography.fontSizeXs,
  },
  scanTriggerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    paddingVertical: Theme.Spacing.xl,
    paddingHorizontal: Theme.Spacing.lg,
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  scanIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.md,
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
  },
  scanTriggerTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  scanTriggerSubtitle: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    marginTop: Theme.Spacing.xs,
  },
  onboardControlsGrid: {
    flexDirection: 'row',
    gap: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
  },
  controlCard: {
    flex: 1,
    padding: Theme.Spacing.md,
    alignItems: 'center',
  },
  controlCardTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginTop: Theme.Spacing.xs,
  },
  controlCardDesc: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  loadingCard: {
    padding: Theme.Spacing.lg,
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  loadingText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    fontWeight: Theme.Typography.fontWeightBold,
    marginTop: Theme.Spacing.sm,
  },
  resultCard: {
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1.5,
    padding: Theme.Spacing.lg,
    flexDirection: 'row',
    marginBottom: Theme.Spacing.md,
  },
  resultIconContainer: {
    marginRight: Theme.Spacing.md,
  },
  resultContent: {
    flex: 1,
  },
  resultTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  resultMessage: {
    fontSize: Theme.Typography.fontSizeXs,
    marginTop: 4,
    lineHeight: 18,
  },
  resultDetailsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    marginTop: Theme.Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  detailsLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  detailsText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  detailsSubtext: {
    fontSize: 10,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  manualCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.lg,
  },
  manualHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  manualTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginLeft: Theme.Spacing.sm,
  },
  manualRow: {
    flexDirection: 'row',
    gap: Theme.Spacing.sm,
  },
  manualInput: {
    flex: 1,
    height: 48,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    paddingHorizontal: Theme.Spacing.md,
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    backgroundColor: '#F9FAFB',
  },
  verifyBtn: {
    height: 48,
    backgroundColor: Theme.Colors.primaryGreen,
    borderRadius: Theme.BorderRadius.md,
    paddingHorizontal: Theme.Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: Theme.Typography.fontSizeXs,
  },
  sandboxTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: 2,
  },
  sandboxSubtitle: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.md,
  },
  sandboxList: {
    gap: Theme.Spacing.sm,
  },
  sandboxItem: {
    backgroundColor: '#FFFFFF',
    borderColor: Theme.Colors.border,
    borderWidth: 1.5,
    borderRadius: Theme.BorderRadius.lg,
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sandboxItemText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  sandboxItemSubtext: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 2,
  },
  simulateBadge: {
    backgroundColor: '#FFF5F5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.sm,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  simulateText: {
    color: Theme.Colors.primaryRed,
    fontSize: 8,
    fontWeight: '900',
  },
  emptySandbox: {
    paddingVertical: Theme.Spacing.lg,
    alignItems: 'center',
  },
  emptySandboxText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
  },
  emptySandboxSubtext: {
    fontSize: 10,
    color: Theme.Colors.textMuted,
    textAlign: 'center',
    marginTop: Theme.Spacing.xs,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.Spacing.lg,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    padding: Theme.Spacing.lg,
    borderRadius: Theme.BorderRadius.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  modalTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  modalBody: {
    gap: Theme.Spacing.sm,
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  disabledInputBox: {
    backgroundColor: '#F3F4F6',
    borderColor: Theme.Colors.border,
    borderWidth: 1.5,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
  },
  disabledInputText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  pickerDropdownContainer: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
    borderWidth: 1.5,
    borderRadius: Theme.BorderRadius.md,
    padding: 2,
  },
  dropdownSelectionItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownSelectionItemActive: {
    backgroundColor: '#FFF5F5',
  },
  dropdownSelectionItemText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
  },
  dropdownSelectionItemTextActive: {
    color: Theme.Colors.primaryRed,
    fontWeight: '700',
  },
  segmentedContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Theme.BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  segmentBtnActive: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: Theme.Colors.primaryGreen,
  },
  segmentBtnInactive: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  segmentBtnText: {
    fontSize: 10,
    fontWeight: '900',
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textSecondary: {
    color: Theme.Colors.textSecondary,
  },
  fareSummaryBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Theme.Spacing.xs,
  },
  fareSummaryLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '700',
    color: '#1E40AF',
  },
  fareSummaryValue: {
    fontSize: Theme.Typography.fontSizeLg,
    fontWeight: '900',
    color: '#1E40AF',
  },
  textInputArea: {
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.sm,
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textPrimary,
    textAlignVertical: 'top',
    height: 80,
  },
  modalSubmitBtn: {
    marginTop: Theme.Spacing.sm,
  },
  globalLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
});
