import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Ticket } from '../../types/database';
import QRCode from 'react-native-qrcode-svg';
import { QrCode, X, CheckCircle, ShieldAlert, Calendar } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTEmptyState } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { firestoreService } from '../../services/firestoreService';

export default function TicketHistoryScreen({ navigation }: any) {
  const { tickets } = useAppStore();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  useEffect(() => {
    const expireOldTickets = async () => {
      const now = Date.now();
      const twoHoursMs = 2 * 60 * 60 * 1000;
      const ticketsToExpire = tickets.filter(
        (t) => t.status === 'purchased' && now - t.timestamp > twoHoursMs
      );

      for (const t of ticketsToExpire) {
        try {
          await firestoreService.updateDoc('tickets', t.ticketId, { status: 'expired' });
        } catch (err) {
          console.error(`Failed to auto-expire ticket ${t.ticketId}:`, err);
        }
      }
    };

    if (tickets.length > 0) {
      expireOldTickets();
    }
  }, [tickets]);

  const getStatusColor = (status: string) => {
    if (status === 'purchased') return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0' };
    if (status === 'scanned') return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' };
    return { bg: '#F3F4F6', text: '#4B5563', border: '#E5E7EB' };
  };

  const getStatusIcon = (status: string) => {
    if (status === 'purchased') return <Calendar size={12} color="#059669" />;
    if (status === 'scanned') return <CheckCircle size={12} color="#1D4ED8" />;
    return <ShieldAlert size={12} color="#4B5563" />;
  };

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader title="Ticket History" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {tickets.length === 0 ? (
          <KMTEmptyState
            title="No Tickets Booked"
            description="You haven't purchased any tickets yet. Book your KMT trip and scan QR tickets on the bus."
            icon={<QrCode size={36} color={Theme.Colors.textMuted} />}
          />
        ) : (
          tickets.map((ticket) => {
            const date = new Date(ticket.timestamp).toLocaleDateString();
            const time = new Date(ticket.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const colors = getStatusColor(ticket.status);
            return (
              <KMTCard
                key={ticket.ticketId}
                onPress={() => setSelectedTicket(ticket)}
                style={styles.ticketCard}
                elevation="sm"
              >
                <View style={styles.ticketLeft}>
                  {/* Status tag */}
                  <View style={styles.statusRow}>
                    <View style={[styles.statusBadge, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                      {getStatusIcon(ticket.status)}
                      <Text style={[styles.statusText, { color: colors.text }]}>{ticket.status}</Text>
                    </View>
                    <Text style={styles.timeText}>{date} {time}</Text>
                  </View>

                  <Text style={styles.stopsText} numberOfLines={1}>
                    {ticket.sourceStop} → {ticket.destinationStop}
                  </Text>
                  <Text style={styles.idText}>
                    ID: {ticket.ticketId}
                  </Text>
                </View>

                <View style={styles.ticketRight}>
                  <Text style={styles.fareText}>₹{ticket.fare}</Text>
                  {ticket.status === 'purchased' && (
                    <View style={styles.tapBadge}>
                      <Text style={styles.tapBadgeText}>TAP QR</Text>
                    </View>
                  )}
                </View>
              </KMTCard>
            );
          })
        )}
      </ScrollView>

      {/* QR Display Modal */}
      <Modal
        visible={!!selectedTicket}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>QR Transit Ticket</Text>
              <TouchableOpacity onPress={() => setSelectedTicket(null)} activeOpacity={0.7} style={styles.closeBtn}>
                <X size={24} color={Theme.Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {selectedTicket && (
              <>
                <View style={styles.qrContainer}>
                  <QRCode
                    value={selectedTicket.ticketId}
                    size={200}
                    color="#000000"
                    backgroundColor="#F9FAFB"
                  />
                  <Text style={styles.qrLabel}>
                    TICKET ID: {selectedTicket.ticketId}
                  </Text>
                </View>

                {/* Journey Detail list */}
                <View style={styles.detailsBox}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Route Boarding</Text>
                    <Text style={styles.detailValue} numberOfLines={1}>
                      {selectedTicket.sourceStop}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Destination</Text>
                    <Text style={styles.detailValue} numberOfLines={1}>
                      {selectedTicket.destinationStop}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Fare Price</Text>
                    <Text style={[styles.detailValue, { color: Theme.Colors.primaryRed }]}>₹{selectedTicket.fare}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Status</Text>
                    <Text style={[styles.detailValue, { textTransform: 'uppercase' }]}>{selectedTicket.status}</Text>
                  </View>
                </View>

                {/* Dismiss */}
                <KMTButton
                  title="Close Ticket"
                  onPress={() => setSelectedTicket(null)}
                  variant="primaryGreen"
                  style={styles.modalCloseButton}
                />
              </>
            )}
          </View>
        </View>
      </Modal>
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
  ticketCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.sm,
  },
  ticketLeft: {
    flex: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Theme.Spacing.xs,
  },
  statusBadge: {
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 2,
    borderRadius: Theme.BorderRadius.round,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginLeft: Theme.Spacing.xs,
  },
  timeText: {
    color: Theme.Colors.textMuted,
    fontSize: 10,
    marginLeft: Theme.Spacing.md,
  },
  stopsText: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  idText: {
    fontSize: 10,
    color: Theme.Colors.textMuted,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    marginTop: 2,
  },
  ticketRight: {
    alignItems: 'flex-end',
    marginLeft: Theme.Spacing.md,
  },
  fareText: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
  },
  tapBadge: {
    backgroundColor: '#FFF5F5',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 3,
    borderRadius: Theme.BorderRadius.sm,
    marginTop: 4,
  },
  tapBadgeText: {
    color: Theme.Colors.primaryRed,
    fontWeight: '800',
    fontSize: 9,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Theme.BorderRadius.xl,
    borderTopRightRadius: Theme.BorderRadius.xl,
    padding: Theme.Spacing.lg,
    alignItems: 'center',
  },
  modalHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  modalTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  closeBtn: {
    padding: 4,
  },
  qrContainer: {
    backgroundColor: '#F9FAFB',
    padding: Theme.Spacing.lg,
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
    alignItems: 'center',
    marginBottom: Theme.Spacing.lg,
  },
  qrLabel: {
    color: Theme.Colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: Theme.Spacing.md,
    letterSpacing: 1,
  },
  detailsBox: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  detailLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    fontWeight: Theme.Typography.fontWeightSemiBold,
  },
  detailValue: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
    maxWidth: 180,
  },
  modalCloseButton: {
    width: '100%',
  },
});
