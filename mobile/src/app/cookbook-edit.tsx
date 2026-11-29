import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SheetHeader } from '@/components/app';
import { Button, PressableScale, Txt } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { COOKBOOK_EMOJIS } from '@/lib/cookbooks';

/** Create a cookbook (no id) or rename / delete one. */
export default function CookbookEdit() {
  const { C, inputStyle } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useApp((s) => s.cookbooks.find((c) => c.id === id));
  const createCookbook = useApp((s) => s.createCookbook);
  const renameCookbook = useApp((s) => s.renameCookbook);
  const deleteCookbook = useApp((s) => s.deleteCookbook);
  const [name, setName] = useState<string>(existing?.name ?? '');
  const [emoji, setEmoji] = useState<string>(existing?.emoji ?? '📒');
  const [confirm, setConfirm] = useState<boolean>(false);

  const save = () => {
    if (!name.trim()) return;
    if (existing) renameCookbook(existing.id, name, emoji);
    else createCookbook(name, emoji);
    haptic.success();
    toast(existing ? 'Cookbook updated' : `${emoji} ${name.trim()} is ready. Add recipes from any recipe page.`);
    goBack();
  };
  const remove = () => {
    if (!existing) return;
    if (!confirm) { setConfirm(true); haptic.medium(); return; }
    deleteCookbook(existing.id);
    toast(`Deleted ${existing.name}. Its recipes are still in My recipes.`);
    goBack();
  };

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="cookbook-edit-screen">
      <SheetHeader title={existing ? 'Edit cookbook' : 'New cookbook'} />
      <View className="px-5">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingBottom: 12 }}>
          {COOKBOOK_EMOJIS.map((e) => (
            <PressableScale key={e} testID={`cookbook-edit-emoji-${e}`} accessibilityLabel={`Icon ${e}`} onPress={() => { haptic.select(); setEmoji(e); }}>
              <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: emoji === e ? C.honey : C.paper, borderWidth: emoji === e ? 1.5 : 0, borderColor: C.ink }}><Txt className="text-[22px]">{e}</Txt></View>
            </PressableScale>
          ))}
        </ScrollView>
        <TextInput testID="cookbook-edit-name" value={name} onChangeText={setName} placeholder="Cookbook name" placeholderTextColor={C.inkFaint} autoFocus returnKeyType="done" onSubmitEditing={save} style={inputStyle} />
        <View className="mt-5"><Button testID="cookbook-edit-save" label={existing ? 'Save' : 'Create cookbook'} onPress={save} disabled={!name.trim()} /></View>
        {existing ? (
          <PressableScale testID="cookbook-edit-delete" accessibilityRole="button" onPress={remove} style={{ alignSelf: 'center' }}>
            <Txt weight="extrabold" className="py-4 text-[15px]" style={{ color: C.berry }}>{confirm ? 'Tap again to delete' : 'Delete cookbook'}</Txt>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}
