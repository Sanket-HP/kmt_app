import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Star, MessageSquare } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';

const ISSUES = ['Bus Cleanliness', 'Driver Behavior', 'Bus Delay', 'Maintenance Issue', 'Overcrowding', 'Other'];

export default function FeedbackScreen({ navigation }: any) {
  const [ratingDriver, setRatingDriver] = useState<number>(5);
  const [ratingBus, setRatingBus] = useState<number>(5);
  const [selectedIssue, setSelectedIssue] = useState<string>('Bus Cleanliness');
  const [feedbackText, setFeedbackText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { submitUserFeedback } = useAppStore();

  const handleSubmit = async () => {
    setSubmitting(true);
    setTimeout(async () => {
      try {
        await submitUserFeedback(ratingDriver, ratingBus, selectedIssue, feedbackText);
        alert('Thank you! Feedback submitted successfully.');
        navigation.navigate('PassengerHome');
      } catch (err: any) {
        alert(err.message || 'Submission failed');
      } finally {
        setSubmitting(false);
      }
    }, 1200);
  };

  const renderStars = (rating: number, setRating: (r: number) => void) => {
    return (
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((val) => (
          <TouchableOpacity key={val} onPress={() => setRating(val)} activeOpacity={0.7} style={styles.starBtn}>
            <Star
              size={26}
              color={val <= rating ? Theme.Colors.secondaryGold : Theme.Colors.textMuted}
              fill={val <= rating ? Theme.Colors.secondaryGold : 'none'}
            />
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title="Transit Feedback"
        showBack={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <KMTCard style={styles.card} elevation="sm">
          {/* Driver Rating */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rate Driver Conduct</Text>
            {renderStars(ratingDriver, setRatingDriver)}
          </View>

          {/* Bus Rating */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rate Bus Cleanliness & Condition</Text>
            {renderStars(ratingBus, setRatingBus)}
          </View>

          {/* Issue Category */}
          <View style={styles.section}>
            <Text style={styles.label}>Report Issue Category</Text>
            <View style={styles.issuesGrid}>
              {ISSUES.map(issue => {
                const isSelected = selectedIssue === issue;
                return (
                  <TouchableOpacity
                    key={issue}
                    onPress={() => setSelectedIssue(issue)}
                    activeOpacity={0.8}
                    style={[
                      styles.issueChip,
                      isSelected ? styles.issueChipActive : styles.issueChipInactive
                    ]}
                  >
                    <Text style={[styles.issueChipText, isSelected ? styles.textActive : styles.textInactive]}>
                      {issue}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Details */}
          <View style={styles.sectionNoMargin}>
            <Text style={styles.label}>Detailed Comments</Text>
            <View style={styles.commentInputContainer}>
              <MessageSquare size={18} color={Theme.Colors.textSecondary} style={styles.messageIcon} />
              <TextInput
                placeholder="Write your comments here... (Optional)"
                multiline={true}
                value={feedbackText}
                onChangeText={setFeedbackText}
                textAlignVertical="top"
                style={styles.commentInput}
              />
            </View>
          </View>
        </KMTCard>

        {/* Submit */}
        <KMTButton
          title="Submit Feedback"
          onPress={handleSubmit}
          loading={submitting}
          variant="primaryGreen"
          style={styles.submitBtn}
        />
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
  },
  card: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.lg,
  },
  section: {
    marginBottom: Theme.Spacing.lg,
  },
  sectionNoMargin: {
    marginBottom: 0,
  },
  sectionTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.sm,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.sm,
    letterSpacing: 0.5,
  },
  starRow: {
    flexDirection: 'row',
  },
  starBtn: {
    marginRight: Theme.Spacing.sm,
  },
  issuesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.Spacing.sm,
  },
  issueChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: Theme.BorderRadius.round,
    borderWidth: 1.5,
  },
  issueChipActive: {
    backgroundColor: '#FFF5F5',
    borderColor: Theme.Colors.primaryRed,
  },
  issueChipInactive: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  issueChipText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  textActive: {
    color: Theme.Colors.primaryRed,
  },
  textInactive: {
    color: Theme.Colors.textSecondary,
  },
  commentInputContainer: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 120,
  },
  messageIcon: {
    marginTop: 2,
    marginRight: Theme.Spacing.sm,
  },
  commentInput: {
    flex: 1,
    height: '100%',
    color: Theme.Colors.textPrimary,
    fontSize: Theme.Typography.fontSizeSm,
    padding: 0,
  },
  submitBtn: {
    width: '100%',
  },
});
