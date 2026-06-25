import React from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  TextInput, 
  ActivityIndicator, 
  Image, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { Theme } from '../theme/theme';

// 1. Safe Container
interface SafeContainerProps {
  children: React.ReactNode;
  bg?: string;
  edges?: Array<'top' | 'bottom' | 'left' | 'right'>;
}
export function SafeContainer({ children, bg = Theme.Colors.background, edges = ['top', 'left', 'right'] }: SafeContainerProps) {
  return (
    <SafeAreaView style={[styles.safeContainer, { backgroundColor: bg }]} edges={edges}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
        style={styles.keyboardView}
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// 2. Premium Card
interface KMTCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  elevation?: 'sm' | 'md' | 'lg';
  border?: boolean;
  style?: any;
}
export function KMTCard({ children, onPress, elevation = 'sm', border = true, style }: KMTCardProps) {
  const CardComponent = onPress ? TouchableOpacity : View;
  
  return (
    <CardComponent 
      onPress={onPress}
      activeOpacity={onPress ? 0.9 : 1.0}
      style={[
        styles.card,
        Theme.Shadows[elevation],
        border && { borderWidth: 1, borderColor: Theme.Colors.border },
        style
      ]}
    >
      {children}
    </CardComponent>
  );
}

// 3. Reusable Button
interface KMTButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primaryGreen' | 'primaryRed' | 'secondaryGold' | 'outline' | 'outlineGold' | 'danger' | 'text';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: any;
}
export function KMTButton({ 
  title, 
  onPress, 
  variant = 'primaryGreen', 
  disabled = false, 
  loading = false, 
  icon,
  style 
}: KMTButtonProps) {
  
  const getVariantStyles = () => {
    switch (variant) {
      case 'primaryRed':
        return { bg: Theme.Colors.primaryRed, text: '#FFFFFF', border: 'transparent' };
      case 'secondaryGold':
        return { bg: Theme.Colors.secondaryGold, text: Theme.Colors.textPrimary, border: 'transparent' };
      case 'outline':
        return { bg: 'transparent', text: Theme.Colors.textPrimary, border: Theme.Colors.border };
      case 'outlineGold':
        return { bg: 'transparent', text: Theme.Colors.secondaryGold, border: Theme.Colors.secondaryGold };
      case 'danger':
        return { bg: Theme.Colors.danger, text: '#FFFFFF', border: 'transparent' };
      case 'text':
        return { bg: 'transparent', text: Theme.Colors.primaryGreen, border: 'transparent' };
      case 'primaryGreen':
      default:
        return { bg: Theme.Colors.primaryGreen, text: '#FFFFFF', border: 'transparent' };
    }
  };

  const vStyles = getVariantStyles();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading }}
      style={[
        styles.button,
        { 
          backgroundColor: vStyles.bg, 
          borderColor: vStyles.border, 
          borderWidth: vStyles.border !== 'transparent' ? 1.5 : 0 
        },
        disabled && styles.buttonDisabled,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator color={vStyles.text} size="small" />
      ) : (
        <View style={styles.buttonContent}>
          {icon && <View style={styles.buttonIcon}>{icon}</View>}
          <Text style={[styles.buttonText, { color: vStyles.text }]}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// 4. Forms Input Field
interface KMTInputProps {
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: any;
  leadingIcon?: React.ReactNode;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  style?: any;
}
export function KMTInput({
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
  keyboardType = 'default',
  leadingIcon,
  maxLength,
  autoCapitalize = 'sentences',
  style
}: KMTInputProps) {
  return (
    <View style={[styles.inputContainer, style]}>
      {leadingIcon && <View style={styles.inputIcon}>{leadingIcon}</View>}
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={Theme.Colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        style={styles.textInput}
        accessible={true}
        accessibilityLabel={placeholder}
        accessibilityHint={`Input field for ${placeholder.toLowerCase()}`}
      />
    </View>
  );
}

// 5. Header Component
interface KMTHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  showLogo?: boolean;
  rightAction?: React.ReactNode;
}
export function KMTHeader({ 
  title, 
  subtitle, 
  showBack = false, 
  onBackPress, 
  showLogo = false, 
  rightAction 
}: KMTHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {showBack && (
          <TouchableOpacity 
            onPress={onBackPress} 
            style={styles.backButton}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={22} color={Theme.Colors.textPrimary} />
          </TouchableOpacity>
        )}
        {showLogo && (
          <Image
            source={require('../../assets/KMT_Logo.png')}
            style={styles.headerLogo as any}
            resizeMode="contain"
          />
        )}
        <View>
          <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          {subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
        </View>
      </View>
      {rightAction && <View style={styles.headerRight}>{rightAction}</View>}
    </View>
  );
}

// 6. Polished Empty State
interface KMTEmptyStateProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  actionTitle?: string;
  onActionPress?: () => void;
}
export function KMTEmptyState({ title, description, icon, actionTitle, onActionPress }: KMTEmptyStateProps) {
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>{icon}</View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {actionTitle && onActionPress && (
        <KMTButton 
          title={actionTitle} 
          onPress={onActionPress} 
          variant="primaryGreen" 
          style={styles.emptyAction}
        />
      )}
    </View>
  );
}

// 7. Full-Screen Loader Overlay
export function KMTLoader({ message = 'Loading...' }: { message?: string }) {
  return (
    <View style={styles.loaderOverlay}>
      <View style={styles.loaderCard}>
        <Image
          source={require('../../assets/KMT_Logo.png')}
          style={styles.loaderLogo as any}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color={Theme.Colors.primaryGreen} />
        <Text style={styles.loaderText}>{message}</Text>
      </View>
    </View>
  );
}

// 8. Uniform Role Badge
export function KMTRoleBadge({ role }: { role: string }) {
  const getRoleColor = () => {
    switch (role.toLowerCase()) {
      case 'admin':
        return { bg: '#EEF2F6', text: '#2563EB' }; // Blue
      case 'driver':
        return { bg: '#FEF3C7', text: '#D97706' }; // Amber
      case 'conductor':
        return { bg: '#F3E8FF', text: '#7C3AED' }; // Purple
      case 'passenger':
      default:
        return { bg: '#ECFDF5', text: '#059669' }; // Emerald
    }
  };

  const colors = getRoleColor();

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.badgeText, { color: colors.text }]}>
        {role.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  card: {
    backgroundColor: Theme.Colors.cardBg,
    borderRadius: Theme.BorderRadius.lg,
    padding: Theme.Spacing.md,
  },
  button: {
    height: 52,
    borderRadius: Theme.BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginRight: Theme.Spacing.sm,
  },
  buttonText: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
  },
  inputContainer: {
    height: 52,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Theme.Spacing.md,
  },
  inputIcon: {
    marginRight: Theme.Spacing.sm,
  },
  textInput: {
    flex: 1,
    height: '100%',
    color: Theme.Colors.textPrimary,
    fontSize: Theme.Typography.fontSizeSm,
  },
  header: {
    height: 64,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Theme.Colors.border,
    paddingHorizontal: Theme.Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: Theme.Spacing.sm,
    padding: Theme.Spacing.xs,
  },
  headerLogo: {
    width: 32,
    height: 32,
    marginRight: Theme.Spacing.sm,
  },
  headerTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 10,
    color: Theme.Colors.textSecondary,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Theme.Spacing.xl,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
  },
  emptyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.md,
  },
  emptyTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  emptyDescription: {
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Theme.Spacing.lg,
  },
  emptyAction: {
    paddingHorizontal: Theme.Spacing.lg,
    height: 44,
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  loaderCard: {
    padding: Theme.Spacing.xl,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  loaderLogo: {
    width: 64,
    height: 64,
    marginBottom: Theme.Spacing.md,
  },
  loaderText: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.textPrimary,
    marginTop: Theme.Spacing.md,
  },
  badge: {
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: Theme.Spacing.xs,
    borderRadius: Theme.BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
  }
});
