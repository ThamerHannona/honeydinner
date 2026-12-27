import { DIETS } from '@/lib/services/genie-recipes';
import type { RecipeLanguage } from '@/lib/types';
import { useTheme } from '@/lib/theme-context';
import React, { useState } from 'react';
import { Alert, Keyboard, Modal, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Crown, Share2, ChevronRight, LogOut, RotateCcw, Sparkles, Trash2, UserPlus, Bot, CalendarClock, CircleHelp } from 'lucide-react-native';
import Constants from 'expo-constants';
import { SheetHeader } from '@/components/app';
import { Logo } from '@/components/brand';
import { Avatar, Card, PressableScale, SectionHeader, Txt } from '@/components/ui';
import { autoPlanLabel } from '@/lib/auto-plan';
import { toast, useApp } from '@/lib/store';
import { leaveKitchen } from '@/lib/household';
import { openPaywall } from '@/lib/plus';
import { confirmAlertsAllowed } from '@/lib/vote-alerts';
import { restorePurchases } from '@/lib/purchases';
import { readShareExtensionLog } from '@/lib/share-inbox';
import { haptic } from '@/lib/theme';

const APP_VERSION = `${Constants.expoConfig?.version ?? '1.0.1'} (${Constants.expoConfig?.ios?.buildNumber ?? '?'})`;

export default function Profile() {
  const { C, inputStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const members = useApp((s) => s.members);
  const household = useApp((s) => s.household);
  const diets = useApp((s) => s.diets);
  const autoPlan = useApp((s) => s.autoPlan);
  const aiLinked = useApp((s) => !!s.aiLink);
  const renameMember = useApp((s) => s.renameMember);
  const clearKitchen = useApp((s) => s.clearKitchen);
  const signOut = useApp((s) => s.signOut);
  const isPlus = useApp((s) => s.isPlus);
  const expiryAlerts = useApp((s) => s.expiryNudges);
  const setExpiryAlerts = useApp((s) => s.setExpiryNudges);
  const voteAlerts = useApp((s) => s.voteNudges);
  const setVoteAlerts = useApp((s) => s.setVoteNudges);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string>('');
  const [logOpen, setLogOpen] = useState<boolean>(false);
  const [logText, setLogText] = useState<string>('');

  const startEdit = (id: string, name: string) => {
    haptic.select();
    setEditingId(id);
    setDraft(name);
  };

  const commitEdit = () => {
    if (editingId) {
      const next = draft.trim();
      if (next) renameMember(editingId, next);
    }
    setEditingId(null);
    Keyboard.dismiss();
  };

  return (
    <View className="flex-1 bg-cream" testID="profile-screen">
      <SheetHeader title="Household" />
      <ScrollView testID="profile-data" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(40, insets.bottom + 24) }} keyboardShouldPersistTaps="handled">
        <Section first>Members</Section>
        <Card padded={false}>
          {members.map((m, i) => (
            <PressableScale
              key={m.id}
              testID={`profile-member-${m.id}`}
              haptics={false}
              accessibilityLabel={`${m.name}. Tap to rename.`}
              onPress={() => (editingId === m.id ? commitEdit() : startEdit(m.id, m.name))}
            >
              <View className="min-h-[60px] flex-row items-center px-4" style={{ gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Avatar member={m} size={36} />
                {editingId === m.id ? (
                  <TextInput
                    testID={`profile-rename-${m.id}`}
                    value={draft}
                    onChangeText={setDraft}
                    autoFocus
                    autoCapitalize="words"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={commitEdit}
                    onBlur={commitEdit}
                    style={[inputStyle, { flex: 1, height: 40, paddingHorizontal: 10, borderRadius: 10, fontSize: 16 }]}
                    accessibilityLabel={`Edit ${m.isMe ? 'your' : m.name + "'s"} name`}
                  />
                ) : (
                  <Txt weight="extrabold" className="flex-1 text-[16px]">{m.name}</Txt>
                )}
                <Txt className="text-[14px]" style={{ color: C.inkSoft }}>{m.isMe ? 'You' : 'Partner'}</Txt>
              </View>
            </PressableScale>
          ))}
          <Row testID="profile-guides" icon={<CircleHelp size={19} color={C.ink} />} label="How to use Honey, Dinner?" onPress={() => router.push('/guides')} />
          <Row testID="profile-invite" icon={<UserPlus size={19} color={C.ink} />} label={household ? 'Kitchen code' : 'Invite your partner'} value={household?.code} onPress={() => router.push('/invite')} />
        </Card>

        <Section>Recipes</Section>
        <Card padded={false}>
          <Row testID="profile-diet" icon={<Sparkles size={19} color={C.ink} />} label="Eating style" value={diets.length ? diets.map((d) => DIETS.find((x) => x.id === d)?.label ?? d).join(', ') : 'Any'} onPress={() => router.push('/eating-style')} first />
          <Row testID="profile-auto-plan" icon={<CalendarClock size={19} color={C.ink} />} label="Auto-Plan" value={autoPlan.on ? autoPlanLabel(autoPlan) : 'Off'} onPress={() => router.push('/auto-plan')} />
          <Row testID="profile-ai-connect" icon={<Bot size={19} color={C.ink} />} label="ChatGPT & Claude" value={aiLinked ? 'Connected' : 'Connect'} onPress={() => router.push('/ai-connect')} />
          <Row testID="profile-how-to-share" icon={<Share2 size={19} color={C.ink} />} label="Save from TikTok & Instagram" onPress={() => router.push('/how-to-share')} />
          <Row testID="profile-tour" icon={<RotateCcw size={19} color={C.ink} />} label="Replay the tour" onPress={() => router.push('/onboarding')} />
        </Card>

        <Section>Notifications</Section>
        <Card padded={false}>
          <ToggleRow label="Food about to expire" value={expiryAlerts} onChange={(on) => { setExpiryAlerts(on); if (on) void confirmAlertsAllowed(); }} testID="toggle-expiry" />
          <ToggleRow label="When my partner votes" value={voteAlerts} onChange={(on) => { setVoteAlerts(on); if (on) void confirmAlertsAllowed(); }} testID="toggle-votes" first={false} />
        </Card>

        <Section>Recipe language</Section>
        <LanguagePicker />

        <Section>Appearance</Section>
        <AppearancePicker />

        <Section>Subscription</Section>
        <Card padded={false}>
          <Row
            testID="profile-plus"
            icon={<Crown size={19} color={C.honeyDark} />}
            label="Honey, Dinner? Plus"
            value={isPlus ? 'On' : undefined}
            onPress={() => openPaywall('profile')}
            first
          />
          <Row
            testID="profile-restore"
            icon={<RotateCcw size={19} color={C.ink} />}
            label="Restore purchases"
            onPress={() => {
              void restorePurchases().then((res) => {
                if (res.ok) { haptic.success(); toast('Plus is back on this phone.'); }
                else toast(res.message);
              });
            }}
          />
        </Card>

        <Section>App</Section>
        <Card padded={false}>
          <Row
            testID="profile-reset"
            icon={<Trash2 size={19} color={C.ink} />}
            label="Clear kitchen data"
            onPress={() => {
              clearKitchen();
              haptic.success();
              toast('Kitchen cleared.');
            }}
            first
          />
          <Row
            testID="profile-sign-out"
            icon={<LogOut size={19} color={C.berry} />}
            label="Reset app"
            tint={C.berry}
            onPress={() => {
              Alert.alert(
                'Reset this kitchen?',
                'Leaves any shared kitchen, clears recipes and lists on this phone, and starts the tour again. Your partner keeps the shared kitchen. Plus stays tied to this Apple ID.',
                [
                  { text: 'Keep cooking', style: 'cancel' },
                  {
                    text: 'Reset app',
                    style: 'destructive',
                    onPress: () => {
                      void (async () => {
                        await leaveKitchen();
                        clearKitchen();
                        signOut();
                        router.dismissAll();
                        router.replace('/onboarding');
                      })();
                    },
                  },
                ],
              );
            }}
          />
        </Card>

        <View className="mt-10 items-center">
          <Logo size="sm" />
          <Pressable
            testID="profile-version"
            delayLongPress={450}
            onLongPress={async () => {
              haptic.select();
              const text = await readShareExtensionLog();
              setLogText(text.trim() || 'No share-extension log yet.');
              setLogOpen(true);
            }}
            accessibilityLabel={`Version ${APP_VERSION}. Long press to open the share extension log.`}
          >
            <Txt className="mt-2 text-[13px]" style={{ color: C.inkSoft }}>
              Version {APP_VERSION}
            </Txt>
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={logOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setLogOpen(false)}>
        <View className="flex-1 bg-cream" testID="share-extension-log" style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
          <View className="flex-row items-center justify-between px-5 pb-3">
            <Txt display weight="bold" className="text-[22px]">Share extension log</Txt>
            <PressableScale testID="share-extension-log-close" onPress={() => setLogOpen(false)}>
              <Txt weight="extrabold" className="text-[16px]">Close</Txt>
            </PressableScale>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
            <Txt className="text-[12px] leading-[18px]" style={{ color: C.inkSoft, fontFamily: 'Menlo' }} selectable>
              {logText}
            </Txt>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const LANGS: { id: RecipeLanguage; label: string; hint: string }[] = [
  { id: 'en', label: 'English', hint: 'Recipes in any language are translated to English.' },
  { id: 'ar', label: 'العربية', hint: 'Recipes in any language are written in Arabic.' },
  { id: 'es', label: 'Español', hint: 'Recipes in any language are written in Spanish.' },
  { id: 'original', label: 'Original', hint: 'Keep each recipe in the language of the post.' },
];

function LanguagePicker() {
  const { C } = useTheme();
  const lang = useApp((s) => s.recipeLanguage);
  const setLang = useApp((s) => s.setRecipeLanguage);
  return (
    <View testID="language-picker" accessibilityLabel="Recipe language" style={{ backgroundColor: C.paper, borderRadius: 20, borderWidth: 1, borderColor: C.hairline, padding: 6 }}>
      <View accessibilityRole="radiogroup" className="flex-row" style={{ gap: 6 }}>
        {LANGS.map((o) => (
          <PressableScale haptics={false} key={o.id} testID={`language-${o.id}`} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: lang === o.id }} onPress={() => { haptic.select(); setLang(o.id); }} style={{ flex: 1 }}>
            <View style={{ minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: lang === o.id ? C.ink : C.transparent }}>
              <Txt weight="bold" style={{ color: lang === o.id ? C.cream : C.ink, fontSize: 14 }}>{o.label}</Txt>
            </View>
          </PressableScale>
        ))}
      </View>
      <Txt className="px-2 pb-1 pt-2.5 text-[13px]" style={{ color: C.inkSoft }} accessibilityLiveRegion="polite">
        {LANGS.find((o) => o.id === lang)?.hint}
      </Txt>
    </View>
  );
}

function AppearancePicker() {
  const { C, mode, setMode } = useTheme();
  return (
    <View testID="appearance-picker" accessibilityLabel="Appearance" style={{ backgroundColor: C.paper, borderRadius: 20, borderWidth: 1, borderColor: C.hairline, padding: 6 }}>
      <View accessibilityRole="radiogroup" className="flex-row" style={{ gap: 6 }}>
        {(['system', 'light', 'dark'] as const).map((option) => (
          <PressableScale haptics={false} key={option} testID={`appearance-${option}`} accessibilityRole="radio" accessibilityLabel={option === 'system' ? 'Use device appearance' : `${option} appearance`} accessibilityState={{ checked: mode === option }} onPress={() => { haptic.select(); setMode(option); }} style={{ flex: 1 }}>
            <View style={{ minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === option ? C.ink : C.transparent }}>
              <Txt weight="bold" style={{ color: mode === option ? C.cream : C.ink, fontSize: 14 }}>{option.charAt(0).toUpperCase() + option.slice(1)}</Txt>
            </View>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

function Section({ children, first = false }: { children: React.ReactNode; first?: boolean }) {
  return <SectionHeader style={{ marginTop: first ? 4 : 28, marginBottom: 8 }}>{children}</SectionHeader>;
}

function Row({
  icon,
  label,
  value,
  onPress,
  tint,
  first = false,
  testID,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress: () => void;
  tint?: string;
  first?: boolean;
  testID?: string;
}) {
  const { C } = useTheme();
  return (
    <PressableScale testID={testID} onPress={onPress} scaleTo={0.98}>
      <View className="min-h-[56px] flex-row items-center px-4" style={{ gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
        <View className="w-9 items-center">{icon}</View>
        <Txt weight="extrabold" className="flex-1 text-[16px]" style={{ color: tint ?? C.ink }}>
          {label}
        </Txt>
        {value ? <Txt numberOfLines={1} className="text-[14px]" style={{ color: C.inkSoft, maxWidth: 150 }}>{value}</Txt> : null}
        <ChevronRight size={18} color={C.inkFaint} />
      </View>
    </PressableScale>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
  first = true,
  testID,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  first?: boolean;
  testID?: string;
}) {
  const { C } = useTheme();
  return (
    <PressableScale testID={testID} haptics={false} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => { haptic.select(); onChange(!value); }}>
      <View className="min-h-[56px] flex-row items-center px-4" style={{ gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
        <View className="w-9 items-center"><Bell size={19} color={C.ink} /></View>
        <Txt weight="extrabold" className="flex-1 text-[16px]">{label}</Txt>
        <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Switch accessible={false} value={value} trackColor={{ true: C.leaf, false: C.line }} />
        </View>
      </View>
    </PressableScale>
  );
}
