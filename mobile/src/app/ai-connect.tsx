import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Check, Copy } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { Button, Txt } from '@/components/ui';
import { createAiLink, revokeAiLink } from '@/lib/ai-link';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

type App = 'claude' | 'chatgpt';
const STEPS: Record<App, string[]> = {
  claude: [
    'Open Claude (claude.ai or the app) and go to Settings → Connectors.',
    'Tap “Add custom connector”. Name it Honey, Dinner?',
    'Paste your link and tap Add. No sign-in needed.',
    'Start a chat and turn on Honey, Dinner? in the tools menu.',
  ],
  chatgpt: [
    'On chatgpt.com (Plus or Pro), open Settings → Apps → Advanced settings and turn on Developer mode.',
    'Back in Apps, tap “Create app”. Name it Honey, Dinner?',
    'Paste your link, choose “No authentication”, tick “I trust this app”, then Create.',
    'In a new chat, pick Honey, Dinner? from the + menu (Developer mode).',
  ],
};
const TRY = ['“Find that salmon I saved.”', '“Plan 5 dinners for next week from my recipes.”', '“What can I make with what’s in my fridge?”', '“Add what I need for the tacos to my grocery list.”'];

export default function AiConnect() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const link = useApp((s) => s.aiLink);
  const [app, setApp] = useState<App>('claude');
  const [busy, setBusy] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const make = async () => {
    haptic.medium();
    setBusy(true);
    try { await createAiLink(); } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };
  const copy = async () => {
    if (!link) return;
    haptic.success();
    await Clipboard.setStringAsync(link.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const off = async () => { haptic.tap(); await revokeAiLink(); toast('Disconnected. That link no longer works.'); };

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="ai-connect-screen">
      <SheetHeader title="ChatGPT & Claude" subtitle="Let your AI see your saved recipes, kitchen and plan, and plan dinners for you." />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 110 }}>
        {link ? (
          <View className="rounded-3xl p-4" style={{ backgroundColor: C.ink }} testID="ai-connect-link">
            <Txt label weight="extrabold" className="text-[12px] uppercase tracking-widest" style={{ color: C.honey }}>Your private link</Txt>
            <Txt weight="semibold" selectable numberOfLines={2} className="mt-2 text-[13px]" style={{ color: C.cream + 'CC' }}>{link.url}</Txt>
            <Pressable testID="ai-connect-copy" accessibilityRole="button" accessibilityLabel="Copy link" onPress={copy}>
              <View className="mt-3 flex-row items-center justify-center rounded-2xl py-3" style={{ gap: 8, backgroundColor: C.honey }}>
                {copied ? <Check size={18} color={C.onHoney} strokeWidth={3} /> : <Copy size={18} color={C.onHoney} />}
                <Txt weight="extrabold" className="text-[15px]" style={{ color: C.onHoney }}>{copied ? 'Copied' : 'Copy link'}</Txt>
              </View>
            </Pressable>
            <Txt weight="semibold" className="mt-3 text-[12px]" style={{ color: C.cream + '99' }}>Anyone with this link can see your recipes and kitchen, so only paste it into your own AI app.</Txt>
          </View>
        ) : (
          <View className="rounded-3xl p-5" style={{ backgroundColor: C.paper, gap: 10 }}>
            <Txt weight="extrabold" className="text-[17px]">Ask your AI things like</Txt>
            {TRY.map((t) => <Txt key={t} weight="semibold" className="text-[15px]" style={{ color: C.inkSoft }}>{t}</Txt>)}
          </View>
        )}

        <View className="mt-7 flex-row rounded-full p-1" style={{ backgroundColor: C.creamDeep }}>
          {(['claude', 'chatgpt'] as App[]).map((a) => (
            <Pressable key={a} testID={`ai-connect-tab-${a}`} style={{ flex: 1 }} onPressIn={() => { haptic.select(); setApp(a); }}>
              <View className="items-center rounded-full py-2.5" style={{ backgroundColor: app === a ? C.ink : 'transparent' }}>
                <Txt weight="extrabold" className="text-[14px]" style={{ color: app === a ? C.cream : C.inkSoft }}>{a === 'claude' ? 'Claude' : 'ChatGPT'}</Txt>
              </View>
            </Pressable>
          ))}
        </View>
        <View className="mt-4" style={{ gap: 12 }} testID="ai-connect-steps">
          {[link ? null : 'Tap “Create my link” below and copy it.', ...STEPS[app]].filter(Boolean).map((s, i) => (
            <View key={s as string} className="flex-row" style={{ gap: 12 }}>
              <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: C.honey }}><Txt weight="extrabold" className="text-[13px]" style={{ color: C.onHoney }}>{i + 1}</Txt></View>
              <Txt weight="semibold" className="flex-1 text-[15px] leading-6">{s}</Txt>
            </View>
          ))}
        </View>
        <Txt weight="semibold" className="mt-6 text-[12px] leading-5" style={{ color: C.inkSoft }}>
          Your AI sees a copy that updates whenever you open the app. When it plans a dinner or adds groceries, they show up here the next time you open Honey, Dinner?.
        </Txt>
        {link ? (
          <Pressable testID="ai-connect-disconnect" onPress={off}>
            <Txt weight="extrabold" className="mt-6 text-center text-[15px]" style={{ color: '#B3261E' }}>Disconnect and delete link</Txt>
          </Pressable>
        ) : null}
      </ScrollView>
      {link ? null : (
        <View className="absolute bottom-0 left-0 right-0 px-5 pt-3" style={{ paddingBottom: Math.max(16, insets.bottom), backgroundColor: C.cream }}>
          <Button testID="ai-connect-create" label={busy ? 'Making your link…' : 'Create my link'} onPress={make} disabled={busy} />
        </View>
      )}
    </View>
  );
}
