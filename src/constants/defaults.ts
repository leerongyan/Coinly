import { Account, AccountType, Category, Ledger } from '@/src/types/models';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: '现金',
  bank: '银行卡',
  alipay: '支付宝',
  wechat: '微信钱包',
  credit: '信用卡/花呗',
  investment: '理财账户',
  other: '其他账户',
};

export const CATEGORY_ICON_CHOICES = [
  'restaurant-outline',
  'cafe-outline',
  'cart-outline',
  'car-outline',
  'bus-outline',
  'home-outline',
  'shirt-outline',
  'game-controller-outline',
  'medkit-outline',
  'book-outline',
  'phone-portrait-outline',
  'airplane-outline',
  'gift-outline',
  'paw-outline',
  'fitness-outline',
  'cash-outline',
  'wallet-outline',
  'trending-up-outline',
  'card-outline',
  'sparkles-outline',
  'briefcase-outline',
  'ellipsis-horizontal-circle-outline',
];

export const COLOR_PALETTE = [
  '#FF7A00',
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#64748B',
  '#84CC16',
];

export function createDefaultLedgers(now: string): Ledger[] {
  return [
    {
      id: 'ledger_default',
      name: '日常账本',
      icon: 'book-outline',
      color: '#FF7A00',
      currency: 'CNY',
      monthlyBudgetCents: 300000, // 3000.00
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultAccounts(now: string): Account[] {
  return [
    {
      id: 'acc_wechat',
      name: '微信钱包',
      type: 'wechat',
      icon: 'chatbubble-ellipses-outline',
      color: '#10B981',
      initialBalanceCents: 0,
      creditLimitCents: 0,
      includeInNetWorth: true,
      note: '微信零钱与零钱通',
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_alipay',
      name: '支付宝',
      type: 'alipay',
      icon: 'wallet-outline',
      color: '#3B82F6',
      initialBalanceCents: 0,
      creditLimitCents: 0,
      includeInNetWorth: true,
      note: '支付宝余额与余额宝',
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_bank',
      name: '储蓄卡',
      type: 'bank',
      icon: 'card-outline',
      color: '#6366F1',
      initialBalanceCents: 0,
      creditLimitCents: 0,
      includeInNetWorth: true,
      note: '工资卡/常用银行卡',
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_cash',
      name: '现金',
      type: 'cash',
      icon: 'cash-outline',
      color: '#F59E0B',
      initialBalanceCents: 0,
      creditLimitCents: 0,
      includeInNetWorth: true,
      note: '手头现金',
      sortOrder: 3,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_credit',
      name: '信用卡',
      type: 'credit',
      icon: 'card-outline',
      color: '#EF4444',
      initialBalanceCents: 0,
      creditLimitCents: 2000000, // 20000.00
      includeInNetWorth: true,
      note: '信用卡或花呗信用账户',
      sortOrder: 4,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultCategories(now: string): Category[] {
  const expenses: [string, string, string, string][] = [
    ['cat_exp_food', '餐饮', 'restaurant-outline', '#FF7A00'],
    ['cat_exp_coffee', '饮品零食', 'cafe-outline', '#F59E0B'],
    ['cat_exp_shopping', '购物', 'cart-outline', '#EC4899'],
    ['cat_exp_daily', '日用', 'sparkles-outline', '#06B6D4'],
    ['cat_exp_transport', '交通', 'bus-outline', '#3B82F6'],
    ['cat_exp_car', '打车/养车', 'car-outline', '#6366F1'],
    ['cat_exp_housing', '住房/水电', 'home-outline', '#8B5CF6'],
    ['cat_exp_cloth', '服饰', 'shirt-outline', '#F43F5E'],
    ['cat_exp_fun', '娱乐', 'game-controller-outline', '#14B8A6'],
    ['cat_exp_medical', '医疗', 'medkit-outline', '#EF4444'],
    ['cat_exp_study', '学习', 'book-outline', '#0EA5E9'],
    ['cat_exp_digital', '数码通讯', 'phone-portrait-outline', '#64748B'],
    ['cat_exp_travel', '旅行', 'airplane-outline', '#10B981'],
    ['cat_exp_gift', '人情/礼物', 'gift-outline', '#FB7185'],
    ['cat_exp_pet', '宠物', 'paw-outline', '#84CC16'],
    ['cat_exp_other', '其他支出', 'ellipsis-horizontal-circle-outline', '#94A3B8'],
  ];

  const incomes: [string, string, string, string][] = [
    ['cat_inc_salary', '工资', 'briefcase-outline', '#10B981'],
    ['cat_inc_bonus', '奖金', 'sparkles-outline', '#F59E0B'],
    ['cat_inc_invest', '理财收益', 'trending-up-outline', '#3B82F6'],
    ['cat_inc_parttime', '兼职副业', 'wallet-outline', '#8B5CF6'],
    ['cat_inc_refund', '报销/退款', 'cash-outline', '#06B6D4'],
    ['cat_inc_other', '其他收入', 'ellipsis-horizontal-circle-outline', '#64748B'],
  ];

  return [
    ...expenses.map(([id, name, icon, color], idx) => ({
      id,
      name,
      type: 'expense' as const,
      icon,
      color,
      isDefault: true,
      sortOrder: idx,
      createdAt: now,
    })),
    ...incomes.map(([id, name, icon, color], idx) => ({
      id,
      name,
      type: 'income' as const,
      icon,
      color,
      isDefault: true,
      sortOrder: idx,
      createdAt: now,
    })),
  ];
}
