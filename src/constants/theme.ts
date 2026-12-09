export interface AppTheme {
  isDark: boolean;
  colors: {
    primary: string;
    primarySoft: string;
    primaryText: string;
    background: string;
    surface: string;
    surfaceAlt: string;
    cardBorder: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    expense: string;
    expenseSoft: string;
    income: string;
    incomeSoft: string;
    transfer: string;
    transferSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    divider: string;
    tabBarBg: string;
    overlay: string;
  };
}

export const LightTheme: AppTheme = {
  isDark: false,
  colors: {
    primary: '#FF7A00',
    primarySoft: '#FFF3E6',
    primaryText: '#FFFFFF',
    background: '#F7F8FA',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F3F6',
    cardBorder: '#ECEEF2',
    text: '#1A1D24',
    textSecondary: '#5D6472',
    textMuted: '#9AA1AF',
    expense: '#EF4444',
    expenseSoft: '#FEF2F2',
    income: '#10B981',
    incomeSoft: '#ECFDF5',
    transfer: '#3B82F6',
    transferSoft: '#EFF6FF',
    warning: '#F59E0B',
    warningSoft: '#FFFBEB',
    danger: '#DC2626',
    dangerSoft: '#FEE2E2',
    divider: '#ECEEF2',
    tabBarBg: '#FFFFFF',
    overlay: 'rgba(15, 23, 42, 0.45)',
  },
};

export const DarkTheme: AppTheme = {
  isDark: true,
  colors: {
    primary: '#FF8A1F',
    primarySoft: '#3B2310',
    primaryText: '#FFFFFF',
    background: '#0F1115',
    surface: '#1A1D24',
    surfaceAlt: '#242833',
    cardBorder: '#2C313E',
    text: '#F3F4F6',
    textSecondary: '#A8B0BE',
    textMuted: '#6E7787',
    expense: '#F87171',
    expenseSoft: '#351B1E',
    income: '#34D399',
    incomeSoft: '#143328',
    transfer: '#60A5FA',
    transferSoft: '#172A45',
    warning: '#FBBF24',
    warningSoft: '#352A11',
    danger: '#F87171',
    dangerSoft: '#3A191B',
    divider: '#282D38',
    tabBarBg: '#161920',
    overlay: 'rgba(0, 0, 0, 0.65)',
  },
};
