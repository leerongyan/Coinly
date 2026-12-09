import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Card, CategoryIcon, SegmentedControl } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { CATEGORY_ICON_CHOICES, COLOR_PALETTE } from '@/src/constants/defaults';
import { useAppStore } from '@/src/store/useAppStore';
import { Category } from '@/src/types/models';
import { toLocalDateTimeString } from '@/src/utils/date';
import { showAlert, showConfirm } from '@/src/utils/dialog';
import { createId } from '@/src/utils/id';

export default function CategoriesScreen() {
  const { colors } = useAppTheme();
  const categories = useAppStore((s) => s.categories);
  const saveCategory = useAppStore((s) => s.saveCategory);
  const removeCategory = useAppStore((s) => s.removeCategory);

  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(CATEGORY_ICON_CHOICES[0]);
  const [color, setColor] = useState(COLOR_PALETTE[0]);

  const list = useMemo(
    () => categories.filter((c) => c.type === catType),
    [categories, catType],
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setIcon(CATEGORY_ICON_CHOICES[0]);
    setColor(COLOR_PALETTE[0]);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showAlert('提示', '请输入分类名称');
      return;
    }
    const payload: Category = {
      id: editing?.id ?? createId('cat'),
      name: name.trim(),
      type: editing?.type ?? catType,
      icon,
      color,
      isDefault: editing?.isDefault ?? false,
      sortOrder: editing?.sortOrder ?? list.length,
      createdAt: editing?.createdAt ?? toLocalDateTimeString(),
    };
    await saveCategory(payload);
    setModalOpen(false);
  };

  const handleDelete = (cat: Category) => {
    if (list.length <= 1) {
      showAlert('提示', '至少保留一个分类');
      return;
    }
    showConfirm(
      '删除分类',
      `确定删除「${cat.name}」？历史账单将保留但分类显示为未分类。`,
      () => removeCategory(cat.id),
      '删除',
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.topWrap}>
        <SegmentedControl
          items={[
            { key: 'expense', label: '支出分类' },
            { key: 'income', label: '收入分类' },
          ]}
          value={catType}
          onChange={setCatType}
        />
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Card style={{ gap: 4 }}>
          {list.map((cat) => (
            <View key={cat.id} style={styles.row}>
              <CategoryIcon icon={cat.icon} color={cat.color} size={36} />
              <Text style={[styles.catName, { color: colors.text }]}>{cat.name}</Text>
              <View style={styles.actions}>
                <Pressable onPress={() => openEdit(cat)} hitSlop={8}>
                  <Ionicons name="create-outline" size={20} color={colors.textSecondary} />
                </Pressable>
                <Pressable onPress={() => handleDelete(cat)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          ))}
        </Card>

        <Pressable onPress={openCreate} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Ionicons name="add" size={20} color="#FFF" />
          <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 15 }}>
            新增{catType === 'expense' ? '支出' : '收入'}分类
          </Text>
        </Pressable>
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {editing ? '编辑分类' : '新增分类'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>分类名称</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="例如：夜宵 / 健身"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.textSecondary }]}>选择图标</Text>
            <View style={styles.iconGrid}>
              {CATEGORY_ICON_CHOICES.map((ic) => (
                <Pressable
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[
                    styles.iconOpt,
                    { backgroundColor: icon === ic ? colors.primarySoft : colors.surfaceAlt },
                  ]}
                >
                  <Ionicons
                    name={ic as keyof typeof Ionicons.glyphMap}
                    size={20}
                    color={icon === ic ? color : colors.textSecondary}
                  />
                </Pressable>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>选择颜色</Text>
            <View style={styles.colorRow}>
              {COLOR_PALETTE.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setColor(c)}
                  style={[styles.dot, { backgroundColor: c }, color === c && styles.dotActive]}
                />
              ))}
            </View>

            <Pressable onPress={handleSave} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 16 }}>保存分类</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topWrap: { paddingHorizontal: 16, paddingTop: 12 },
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  catName: { flex: 1, marginLeft: 12, fontSize: 15, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 14 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingVertical: 14,
  },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '600' },
  input: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconOpt: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dot: { width: 24, height: 24, borderRadius: 12 },
  dotActive: { borderWidth: 3, borderColor: '#FFF' },
  saveBtn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
});
