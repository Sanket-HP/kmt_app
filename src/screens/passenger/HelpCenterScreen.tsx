import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTInput } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { HelpCircle, Phone, Mail, MapPin, ChevronDown, ChevronUp, MessageSquare, ShieldAlert } from 'lucide-react-native';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_DATA: FaqItem[] = [
  {
    question: "How do I purchase a QR Ticket?",
    answer: "Go to the Route Planner tab, search for your source and destination stop, select your passenger type, and tap 'Calculate Best Route & Fare'. Review the optimal journey, tap 'Purchase QR Ticket', select your payment method (UPI, Card, Net Banking), and verify. Once authorized, your ticket activates immediately with a valid QR code in your history."
  },
  {
    question: "How do I renew my Student or Senior Pass?",
    answer: "Go to the Passes tab, select 'Apply for New Pass' or choose the pass category (Student, Monthly, or Senior Citizen), upload any required documents, complete the Razorpay payment, and your digital pass will be updated with a new expiration date."
  },
  {
    question: "What should I do if my payment fails but money is debited?",
    answer: "Do not worry. KMT Connect has an automatic reconciliation system. If money is deducted but the ticket is not activated, the transaction status will resolve automatically within 2 hours. If it doesn't, contact support with your Order ID."
  },
  {
    question: "How does the AI live tracking predict arrival times?",
    answer: "The AI Operations engine uses active bus GPS speed, directional bearing, route stop sequence distances, and live delay broadcasts from the drivers to estimate arrival times dynamically. It also factors in typical traffic delay buffers."
  },
  {
    question: "Can I use my tickets and passes offline?",
    answer: "Yes! KMT Connect caches your active tickets and passes locally on your device. During offline trips, you can present your cached QR code to the conductor. The conductor's device validates the QR signature offline."
  }
];

export default function HelpCenterScreen({ navigation }: any) {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleFaq = (index: number) => {
    if (expandedFaq === index) {
      setExpandedFaq(null);
    } else {
      setExpandedFaq(index);
    }
  };

  const handleSubmitTicket = () => {
    if (!subject.trim() || !message.trim()) {
      Alert.alert("Validation Error", "Please provide a subject and details for your inquiry.");
      return;
    }

    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      Alert.alert(
        "Support Ticket Filed",
        "Your inquiry was registered successfully. KMT Support will review and contact you within 24 hours.",
        [{ text: "OK", onPress: () => { setSubject(''); setMessage(''); } }]
      );
    }, 1200);
  };

  return (
    <SafeContainer>
      <KMTHeader 
        title="Help & Support Center" 
        showBack={true} 
        onBackPress={() => navigation.goBack()} 
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Contact Info Card */}
        <KMTCard style={styles.contactCard} elevation="sm">
          <Text style={styles.cardTitle}>Contact KMT Helpline</Text>
          
          <View style={styles.contactRow}>
            <Phone size={18} color={Theme.Colors.primaryGreen} />
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>24/7 Helpline</Text>
              <Text style={styles.contactVal}>+91 231 254 7851</Text>
            </View>
          </View>

          <View style={[styles.contactRow, styles.rowBorder]}>
            <Mail size={18} color={Theme.Colors.primaryGreen} />
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>Support Email</Text>
              <Text style={styles.contactVal}>support@kmtconnect.org</Text>
            </View>
          </View>

          <View style={[styles.contactRow, styles.rowBorder]}>
            <MapPin size={18} color={Theme.Colors.primaryGreen} />
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>KMT Central Office</Text>
              <Text style={styles.contactVal}>CBS Complex, Station Road, Kolhapur</Text>
            </View>
          </View>
        </KMTCard>

        {/* FAQs Section */}
        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
        <View style={styles.faqList}>
          {FAQ_DATA.map((faq, index) => {
            const isExpanded = expandedFaq === index;
            return (
              <KMTCard key={index} style={styles.faqCard} elevation="sm">
                <TouchableOpacity 
                  onPress={() => toggleFaq(index)} 
                  activeOpacity={0.7}
                  style={styles.faqQuestionRow}
                >
                  <HelpCircle size={18} color={Theme.Colors.primaryRed} style={{ marginTop: 2 }} />
                  <Text style={styles.faqQuestion}>{faq.question}</Text>
                  {isExpanded ? (
                    <ChevronUp size={18} color={Theme.Colors.textSecondary} />
                  ) : (
                    <ChevronDown size={18} color={Theme.Colors.textSecondary} />
                  )}
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.faqAnswerContainer}>
                    <Text style={styles.faqAnswer}>{faq.answer}</Text>
                  </View>
                )}
              </KMTCard>
            );
          })}
        </View>

        {/* File Inquiry Form */}
        <Text style={styles.sectionTitle}>File a Support Query</Text>
        <KMTCard style={styles.formCard} elevation="sm">
          <View style={styles.formHeader}>
            <MessageSquare size={20} color={Theme.Colors.primaryGreen} />
            <Text style={styles.formTitle}>New Support Ticket</Text>
          </View>

          <View style={styles.formBody}>
            <Text style={styles.inputLabel}>Subject</Text>
            <KMTInput
              placeholder="E.g. Double payment deduction"
              value={subject}
              onChangeText={setSubject}
            />

            <Text style={styles.inputLabel}>Detailed Description</Text>
            <TextInput
              placeholder="Describe your issue with transaction ID or pass ID..."
              placeholderTextColor={Theme.Colors.textMuted}
              value={message}
              onChangeText={setMessage}
              multiline={true}
              numberOfLines={4}
              style={styles.textArea}
            />

            <KMTButton
              title="Submit Support Inquiry"
              onPress={handleSubmitTicket}
              loading={submitting}
              variant="primaryGreen"
              style={styles.submitBtn}
            />
          </View>
        </KMTCard>
      </ScrollView>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
    gap: Theme.Spacing.md,
  },
  contactCard: {
    padding: Theme.Spacing.lg,
  },
  cardTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    textTransform: 'uppercase',
    marginBottom: Theme.Spacing.md,
    letterSpacing: 0.5,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Theme.Spacing.sm,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#EEF2F6',
    marginTop: Theme.Spacing.xs,
    paddingTop: Theme.Spacing.md,
  },
  contactInfo: {
    marginLeft: Theme.Spacing.md,
  },
  contactLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
    textTransform: 'uppercase',
  },
  contactVal: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.xs,
    letterSpacing: 0.5,
  },
  faqList: {
    gap: Theme.Spacing.sm,
  },
  faqCard: {
    padding: Theme.Spacing.md,
  },
  faqQuestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Theme.Spacing.sm,
  },
  faqQuestion: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    flex: 1,
  },
  faqAnswerContainer: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: Theme.Spacing.sm,
    marginTop: Theme.Spacing.sm,
  },
  faqAnswer: {
    fontSize: 11,
    color: Theme.Colors.textSecondary,
    lineHeight: 16,
  },
  formCard: {
    padding: Theme.Spacing.lg,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  formTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    textTransform: 'uppercase',
  },
  formBody: {
    gap: Theme.Spacing.sm,
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  textArea: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  submitBtn: {
    width: '100%',
    marginTop: Theme.Spacing.xs,
  },
});
