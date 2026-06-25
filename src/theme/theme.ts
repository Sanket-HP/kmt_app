export const Theme = {
  Colors: {
    primaryGreen: '#0F7A3D', // Official government green
    primaryRed: '#D32F2F',   // KMT Red
    secondaryGold: '#FFC107', // KMT Gold
    background: '#F8F9FA',
    cardBg: '#FFFFFF',
    textPrimary: '#111827',  // gray-900
    textSecondary: '#4B5563', // gray-600
    textMuted: '#9CA3AF',     // gray-400
    border: '#E5E7EB',       // gray-200
    success: '#10B981',      // green-500
    warning: '#F59E0B',      // amber-500
    danger: '#EF4444',       // red-500
    info: '#3B82F6',         // blue-500
    overlay: 'rgba(0, 0, 0, 0.5)'
  },
  Typography: {
    fontSizeXl: 28,
    fontSizeLg: 20,
    fontSizeMd: 16,
    fontSizeSm: 14,
    fontSizeXs: 11,
    fontWeightBold: '800' as const,
    fontWeightSemiBold: '600' as const,
    fontWeightNormal: '400' as const
  },
  Spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32
  },
  BorderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    round: 9999
  },
  Shadows: {
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 2
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.1,
      shadowRadius: 6,
      elevation: 4
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8
    }
  }
};
