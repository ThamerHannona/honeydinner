import { useTheme } from '@/lib/theme-context';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, Share, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import Animated, { Easing, FadeIn, FadeInDown, FadeInRight, FadeOutLeft, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import * as Notifications from 'expo-notifications';
import { ArrowLeft, BookMarked, Camera, Check, Heart, KeyRound, Leaf, Link2, Minus, Plus as PlusIcon, Receipt, Share2, ShoppingBasket, Sparkles, User, Users, Utensils } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { askGenieForRecipes, ideaToDraft, type GenieIdea } from '@/lib/services/genie-recipes';
import { starterRecipes } from '@/lib/mock-data';
import { Logo, OfficialLogo, PLATFORM_COLOR, PlatformGlyph } from '@/components/brand';
import { Confetti } from '@/components/confetti';
import { RecipeImage } from '@/components/recipe-image';
import { askForReviewOnce } from '@/lib/review';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { ADD_TO_SHARE_STEPS, SHARE_STEPS } from '@/components/onboarding-demos';
import { ShareVideo } from '@/components/share-video';
import { GenieBubble, HardShadow, Highlight, PressableScale, Txt } from '@/components/ui';
import { createKitchen, joinKitchen } from '@/lib/household';
import { DIETS } from '@/lib/services/genie-recipes';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import type { Diet, RecipeLanguage } from '@/lib/types';
import { NudgePreview } from '@/components/nudge-preview';

type Step = 'welcome' | 'name' | 'goal' | 'sources' | 'taste' | 'save' | 'addapp' | 'scan' | 'genie' | 'household' | 'nudges' | 'plus' | 'ready';
const ALL_STEPS: Step[] = ['welcome', 'name', 'goal', 'sources', 'taste', 'save', 'addapp', 'scan', 'genie', 'household', 'nudges', 'plus', 'ready'];

type Goal = 'save' | 'fridge' | 'decide' | 'healthy' | 'waste' | 'shop';
const GOALS: { id: Goal; title: string; sub: string }[] = [
  { id: 'save', title: 'Save recipes I find online', sub: 'TikTok, Instagram, blogs, all in one place' },
  { id: 'fridge', title: 'Cook with what I already have', sub: 'Dinner ideas from my fridge and pantry' },
  { id: 'decide', title: 'Stop the “what’s for dinner?” debate', sub: 'Decide together, fast' },
  { id: 'healthy', title: 'Eat healthier or hit my macros', sub: 'Protein, carbs, my eating style' },
  { id: 'waste', title: 'Waste less food', sub: 'Use things up before they go off' },
  { id: 'shop', title: 'Make grocery runs easier', sub: 'One shared list, sorted by aisle' },
];

type Source = 'tiktok' | 'instagram' | 'web' | 'cookbook' | 'family' | 'screens';
const SOURCES: { id: Source; title: string }[] = [
  { id: 'tiktok', title: 'TikTok' },
  { id: 'instagram', title: 'Instagram' },
  { id: 'web', title: 'Recipe websites' },
  { id: 'cookbook', title: 'Cookbooks' },
  { id: 'family', title: 'Family recipes' },
  { id: 'screens', title: 'Screenshots' },
];

const SOURCE_ICON = 54;

/**
 * Recipe-source icons: the real TikTok and Instagram app logos, and for the rest
 * the icons the app already uses for those sources (web and photo platform badges,
 * the cookbook bookmark from the recipe page, the household icon).
 */
function SourceIcon({ id }: { id: Source }) {
  const { C } = useTheme();
  if (id === 'tiktok' || id === 'instagram') return <OfficialLogo platform={id} size={SOURCE_ICON} />;
  const tile = (bg: string, child: React.ReactNode) => (
    <View style={{ width: SOURCE_ICON, height: SOURCE_ICON, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>{child}</View>
  );
  if (id === 'web') return tile(PLATFORM_COLOR.web, <PlatformGlyph platform="web" size={30} />);
  if (id === 'screens') return tile(PLATFORM_COLOR.photo, <PlatformGlyph platform="photo" size={30} />);
  if (id === 'cookbook') return tile(C.creamDeep, <BookMarked size={30} color={C.ink} />);
  return tile(C.creamDeep, <Users size={30} color={C.ink} />);
}

const DEMO_STAGES = ['Watching the video…', 'Reading the caption and on-screen text…', 'Writing clean, numbered steps…', 'Done!'];

type HouseMode = 'partner' | 'join' | 'solo' | null;

const LANGS: { id: RecipeLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'ar', label: 'العربية' },
  { id: 'es', label: 'Español' },
  { id: 'original', label: 'Original' },
];

export default function Onboarding() {
  const { C, inputStyle } = useTheme();
  const [footerH, setFooterH] = useState(96);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const members = useApp((s) => s.members);
  const renameMember = useApp((s) => s.renameMember);
  const invitePartner = useApp((s) => s.invitePartner);
  const completeOnboarding = useApp((s) => s.completeOnboarding);
  const household = useApp((s) => s.household);
  const diets = useApp((s) => s.diets);
  const setDiets = useApp((s) => s.setDiets);
  const lang = useApp((s) => s.recipeLanguage);
  const setLang = useApp((s) => s.setRecipeLanguage);
  const setExpiryNudges = useApp((s) => s.setExpiryNudges);

  const me = members.find((m) => m.isMe);
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState<string>(me?.name && me.name !== 'You' ? me.name : '');
  const [houseMode, setHouseMode] = useState<HouseMode>(household ? 'partner' : null);
  const [partner, setPartner] = useState<string>(members.find((m) => !m.isMe)?.name ?? '');
  const [code, setCode] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const recipes = useApp((s) => s.recipes);
  const pantry = useApp((s) => s.pantry);
  const recipeBase = useRef(recipes.length);
  const pantryBase = useRef(pantry.length);
  const newRecipe = recipes.length > recipeBase.current ? recipes[0] : null;
  const scannedCount = Math.max(0, pantry.length - pantryBase.current);
  const [link, setLink] = useState<string>('');
  const [plat, setPlat] = useState<'tiktok' | 'instagram'>('tiktok');
  const [idea, setIdea] = useState<GenieIdea | null>(null);
  const [ideaSaved, setIdeaSaved] = useState<boolean>(false);
  const isPlus = useApp((s) => s.isPlus);
  const STEPS = useMemo(() => ALL_STEPS.filter((s) => s !== 'plus' || !isPlus), [isPlus]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [burst, setBurst] = useState<number>(0);
  const celebrate = () => setBurst((b) => b + 1);
  const [demo, setDemo] = useState<'idle' | 'running'>('idle');
  const [demoStage, setDemoStage] = useState<number>(0);
  const [servings, setServings] = useState<number>(0);
  const demoProgress = useSharedValue(0);
  const demoBar = useAnimatedStyle(() => ({ width: `${demoProgress.value * 100}%` }));

  // Celebrate the real wins: first recipe in, kitchen stocked.
  const newId = recipes.length > recipeBase.current ? recipes[0]?.id : undefined;
  useEffect(() => { if (newId) { celebrate(); haptic.celebrate(); } }, [newId]);
  const stocked = scannedCount > 0;
  useEffect(() => { if (stocked) celebrate(); }, [stocked]);

  const runDemo = () => {
    if (demo === 'running') return;
    haptic.tap();
    setDemo('running');
    setDemoStage(0);
    demoProgress.value = 0;
    demoProgress.value = withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.quad) });
    DEMO_STAGES.forEach((_, i) => setTimeout(() => setDemoStage(i), i * 1100));
    setTimeout(() => {
      const sample = starterRecipes()[0];
      if (sample) {
        // The demo "import" becomes the user's own recipe (not a Sample), so it counts as their first.
        const copy = { ...sample, id: `demo-${sample.id.replace(/^sample-/, '')}`, saved: true, importedAt: new Date().toISOString() };
        if (!useApp.getState().recipes.some((r) => r.id === copy.id)) useApp.setState((st) => ({ recipes: [copy, ...st.recipes] }));
      }
      setDemo('idle');
    }, 3700);
  };
  const genie = useMutation({
    mutationFn: () => askGenieForRecipes({ diets, pantry, servings: 2, avoid: recipes.map((r) => r.title), mood: 'easy weeknight', lang: lang === 'original' ? 'en' : lang, onboarding: true }),
    onSuccess: (list) => { haptic.success(); setIdea(list[0] ?? null); useApp.getState().setGenieUsed(); },
    onError: () => toast('The genie is napping. Try again in a sec.'),
  });

  const idx = STEPS.indexOf(step);
  const first = name.trim().split(' ')[0] || 'friend';
  const partnerFirst = partner.trim().split(' ')[0] || null;

  const go = (s: Step) => {
    Keyboard.dismiss();
    haptic.tap();
    setStep(s);
  };
  const next = () => go(STEPS[Math.min(idx + 1, STEPS.length - 1)]);
  const back = () => go(STEPS[Math.max(idx - 1, 0)]);

  const finish = () => {
    haptic.success();
    if (newRecipe || ideaSaved) void askForReviewOnce(1500);
    completeOnboarding(name.trim() || undefined);
    router.replace('/');
  };

  const saveName = () => {
    if (me && name.trim()) renameMember(me.id, name.trim());
    next();
  };

  const startKitchen = async () => {
    if (busy) return;
    if (partner.trim()) invitePartner(partner.trim());
    setBusy(true);
    try {
      await createKitchen();
      haptic.success();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const joinWithCode = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await joinKitchen(code);
      haptic.success();
      toast('You’re in! Your kitchens are now one. 🎉');
      next();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    if (!household) return;
    try {
      await Share.share({
        message:
          `${partnerFirst ? `${partnerFirst}! ` : ''}Join our kitchen on Honey, Dinner? 🍽️\n\n` +
          `No more “I dunno, what do YOU want?” 😅\n\n` +
          `1. Install Honey, Dinner?\n2. Open it → “Who’s eating?” → “I have a code”\n3. Enter: ${household.code}`,
      });
    } catch {
      /* dismissed */
    }
  };

  const askNudges = async () => {
    try {
      const res = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } });
      setExpiryNudges(res.granted);
      if (res.granted) haptic.success();
    } catch {
      /* ignore */
    }
    next();
  };

  // ── Copy: FridgeGenie's running commentary ───────────────────────────
  const genieSays: Record<Step, string> = useMemo(
    () => ({
      welcome: 'Hi! I’m FridgeGenie. I live in your fridge. I judge nothing… except that yogurt from March.',
      name: 'I’ll remember it. Unlike that half onion in the back of the drawer.',
      goal: goals.length ? `Noted. I’ll make ${goals.length > 1 ? 'all of that' : 'that'} happen.` : 'Pick as many as you like. I’m an overachiever.',
      sources: sources.includes('cookbook') || sources.includes('family') ? 'Cookbooks and grandma’s cards too? Snap a photo and I’ll type it up.' : 'Wherever they live, I’ll bring them home.',
      plus: 'Free is great. Plus is “never hit a limit, cook hands-free every night” great.',
      household: 'Last step with people in it. Ending the “I dunno, what do YOU want?” debate since 2026.',
      taste: 'No judgment. Okay — a little judgment for pineapple on pizza.',
      save: newRecipe ? `“${newRecipe.title}”! Excellent taste. I’m saving that one to my brag folder.` : 'Go find a dinner on TikTok or Instagram. I’ll wait. I’m very good at waiting. I live in a fridge.',
      addapp: 'Do this once and I’m always one tap away. Like the snack shelf in the door.',
      scan: scannedCount ? `${scannedCount} things! ${pantry.slice(0, 2).map((p) => p.name).join(' and ')}… and hope. Workable.` : 'Show me the fridge. I promise not to comment on the mystery container. Much.',
      genie: idea ? (ideaSaved ? 'Locked in. Look at us, deciding dinner like adults.' : 'Fresh from my brain. Want it tonight?') : 'Watch this. I’ll make dinner out of what you’ve got.',
      nudges: 'Only for emergencies. Like wilting cilantro.',
      ready: `${first}, your kitchen is ready. Let’s go make something worth bragging about.`,
    }),
    [first, newRecipe, scannedCount, idea, ideaSaved, pantry, goals, sources],
  );

  const primary = (label: string, onPress: () => void, opts?: { disabled?: boolean; loading?: boolean; testID?: string }) => (
    <PressableScale testID={opts?.testID ?? 'onboarding-next'} accessibilityRole="button" accessibilityLabel={label} disabled={opts?.disabled || opts?.loading} onPress={onPress}>
      <HardShadow color={C.honey} radius={32}>
        <View className="flex-row items-center justify-center" style={{ height: 58, borderRadius: 32, backgroundColor: C.ink, opacity: opts?.disabled ? 0.45 : 1, gap: 8 }}>
          {opts?.loading ? <ActivityIndicator color={C.cream} /> : null}
          <Txt weight="extrabold" className="text-[17px]" style={{ color: C.cream }}>{label}</Txt>
        </View>
      </HardShadow>
    </PressableScale>
  );
  const secondary = (label: string, onPress: () => void, testID: string) => (
    <PressableScale testID={testID} accessibilityRole="button" onPress={onPress} style={{ alignSelf: 'center' }}>
      <Txt weight="extrabold" className="px-4 py-3 text-[15px]" style={{ color: C.inkSoft }}>{label}</Txt>
    </PressableScale>
  );

  const Heading = ({ eyebrow, title, hl }: { eyebrow: string; title: string; hl?: string }) => (
    <View className="mb-4">
      <Txt label weight="extrabold" className="mb-2 text-[13px]" style={{ color: C.leafDark, letterSpacing: 1.2 }}>{eyebrow}</Txt>
      <Txt display weight="bold" className="text-[32px] leading-[36px]" style={{ letterSpacing: -1 }}>{title}</Txt>
      {hl ? <View className="mt-1 self-start"><Highlight style={{ fontSize: 30, lineHeight: 34 }}>{hl}</Highlight></View> : null}
    </View>
  );

  const Choice = ({ icon, title, sub, on, onPress, testID }: { icon: React.ReactNode; title: string; sub: string; on: boolean; onPress: () => void; testID: string }) => (
    <PressableScale testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress}>
      <View className="flex-row items-center rounded-[22px] px-4 py-4" style={{ gap: 14, backgroundColor: on ? C.honey : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
        <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: on ? C.cream : C.cream }}>{icon}</View>
        <View className="flex-1">
          <Txt weight="extrabold" className="text-[16px]" style={{ color: on ? C.onHoney : C.ink }}>{title}</Txt>
          <Txt weight="semibold" className="mt-0.5 text-[13px]" style={{ color: on ? C.onHoney : C.inkSoft }}>{sub}</Txt>
        </View>
        {on ? <Check size={20} color={C.onHoney} strokeWidth={3} /> : null}
      </View>
    </PressableScale>
  );

  // ── Steps ─────────────────────────────────────────────────────────────
  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (step === 'welcome') {
    body = (
      <View className="flex-1 items-center justify-center">
        <Logo size="md" />
        <View className="mt-1"><AnimatedFridgeGenie size={128} mood="idle" testID="onboarding-genie" /></View>
        <Txt display weight="bold" className="mt-4 text-center text-[34px] leading-[38px]" style={{ letterSpacing: -1.2 }}>Dinner, decided</Txt>
        <View className="mt-1"><Highlight style={{ fontSize: 34, lineHeight: 37 }}>together.</Highlight></View>
        <Txt className="mt-4 text-center text-[16px] leading-[23px]" style={{ color: C.inkSoft, maxWidth: 330 }}>
          Save recipes from TikTok & Instagram, know what’s in your fridge, and stop asking “what’s for dinner?” 400 times a week.
        </Txt>
      </View>
    );
    footer = primary('Let’s eat 🍽️', next);
  }

  if (step === 'name') {
    body = (
      <View>
        <Heading eyebrow="NICE TO MEET YOU" title="First things first —" hl="what do I call you?" />
        <TextInput
          testID="onboarding-name"
          value={name}
          onChangeText={setName}
          placeholder="Your first name"
          placeholderTextColor={C.inkFaint}
          autoCapitalize="words"
          autoCorrect={false}
          autoFocus
          returnKeyType="next"
          onSubmitEditing={saveName}
          style={[inputStyle, { height: 58, borderRadius: 18, paddingHorizontal: 18, fontSize: 20 }]}
        />
      </View>
    );
    footer = primary(name.trim() ? `That’s me, ${first}` : 'Next', saveName, { disabled: !name.trim() });
  }

  if (step === 'goal') {
    body = (
      <View style={{ gap: 10 }}>
        <Heading eyebrow="SO I CAN HELP THE RIGHT WAY" title="What do you want" hl="help with?" />
        {GOALS.map((g) => {
          const on = goals.includes(g.id);
          const Icon = { save: Heart, fridge: Sparkles, decide: Users, healthy: Leaf, waste: Utensils, shop: ShoppingBasket }[g.id];
          return (
            <Choice key={g.id} testID={`onboarding-goal-${g.id}`} icon={<Icon size={20} color={C.ink} />} title={g.title} sub={g.sub} on={on}
              onPress={() => { haptic.select(); setGoals(on ? goals.filter((x) => x !== g.id) : [...goals, g.id]); }} />
          );
        })}
      </View>
    );
    footer = primary(goals.length ? 'Continue' : 'Pick at least one', next, { disabled: !goals.length, testID: 'onboarding-goal-next' });
  }

  if (step === 'sources') {
    body = (
      <View>
        <Heading eyebrow="YOUR RECIPES" title="Where do your recipes" hl="usually come from?" />
        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
          {SOURCES.map((src) => {
            const on = sources.includes(src.id);
            return (
              <PressableScale key={src.id} testID={`onboarding-source-${src.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ width: '48%' }}
                onPress={() => { haptic.select(); setSources(on ? sources.filter((x) => x !== src.id) : [...sources, src.id]); }}>
                <View className="items-center rounded-[22px] py-2.5" style={{ backgroundColor: on ? C.honey : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
                  <View style={{ width: SOURCE_ICON, height: SOURCE_ICON, alignItems: 'center', justifyContent: 'center' }}><SourceIcon id={src.id} /></View>
                  <Txt weight="extrabold" className="mt-1 text-[15px]" style={{ color: on ? C.onHoney : C.ink }}>{src.title}</Txt>
                  {on ? <View className="absolute right-3 top-3"><Check size={16} color={C.onHoney} strokeWidth={3} /></View> : null}
                </View>
              </PressableScale>
            );
          })}
        </View>
        <Txt weight="semibold" className="mt-4 text-[13px]" style={{ color: C.inkSoft }}>All of these work: share a post or link, or snap a photo of a page or screenshot.</Txt>
      </View>
    );
    const goSave = () => {
      if (sources.includes('instagram') && !sources.includes('tiktok')) setPlat('instagram');
      next();
    };
    footer = primary(sources.length ? 'Continue' : 'Pick at least one', goSave, { disabled: !sources.length, testID: 'onboarding-sources-next' });
  }

  if (step === 'plus') {
    body = (
      <View className="items-center">
        <AnimatedFridgeGenie size={104} mood="working" testID="onboarding-plus-genie" />
        <Txt display weight="bold" className="mt-3 text-center text-[30px] leading-[34px]" style={{ letterSpacing: -1 }}>Try Plus free</Txt>
        <View className="mt-1"><Highlight style={{ fontSize: 30, lineHeight: 34 }}>for a whole week.</Highlight></View>
        <View className="mt-5 w-full overflow-hidden rounded-3xl" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
          {[
            goals.includes('save') || !goals.length ? 'Save every recipe you find, no weekly limit' : 'Unlimited recipe imports',
            goals.includes('fridge') || goals.includes('waste') ? 'Scan your fridge and receipts as often as you like' : 'Unlimited fridge and receipt scans',
            goals.includes('healthy') ? 'Unlimited FridgeGenie dinners that hit your macros' : 'Unlimited FridgeGenie dinner ideas',
            'Hands-free cooking: voice and step pictures, every night',
          ].map((t, i) => (
            <View key={t} className="flex-row items-center px-4 py-3.5" style={{ gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.hairline }}>
              <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: C.honey }}><Check size={14} color={C.onHoney} strokeWidth={3} /></View>
              <Txt weight="bold" className="flex-1 text-[15px]">{t}</Txt>
            </View>
          ))}
        </View>
        <View className="mt-4 w-full" style={{ gap: 8 }}>
          {[['Today', 'Everything unlocked. No charge.'], ['Day 5', 'We send you a reminder.'], ['Day 7', 'Plus starts, unless you cancel. Takes 10 seconds in Settings.']].map(([d, t], i) => (
            <View key={d} className="flex-row items-center" style={{ gap: 12 }}>
              <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: i === 0 ? C.ink : C.paper, borderWidth: 1, borderColor: C.hairline }}>
                <Txt weight="extrabold" className="text-[11px]" style={{ color: i === 0 ? C.cream : C.ink }}>{i === 0 ? '✓' : i === 1 ? '🔔' : '★'}</Txt>
              </View>
              <View className="flex-1">
                <Txt weight="extrabold" className="text-[14px]">{d}</Txt>
                <Txt weight="semibold" className="text-[13px]" style={{ color: C.inkSoft }}>{t}</Txt>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
    footer = (
      <View style={{ gap: 4 }}>
        {primary('Start my free week', () => { haptic.tap(); router.push({ pathname: '/plus', params: { reason: 'onboarding' } }); next(); }, { testID: 'onboarding-start-trial' })}
        {secondary('Not now, keep it free', next, 'onboarding-skip-plus')}
      </View>
    );
  }

  if (step === 'household') {
    const joined = !!household && household.members.length > 1;
    body = (
      <View style={{ gap: 12 }}>
        <Heading eyebrow="NOW BRING YOUR PERSON" title="Who’s eating" hl="with you?" />
        <Choice testID="house-partner" icon={<Users size={20} color={C.ink} />} title="Me + my partner" sub="Share recipes, pantry, groceries & votes" on={houseMode === 'partner'} onPress={() => { haptic.select(); setHouseMode('partner'); }} />
        <Choice testID="house-join" icon={<KeyRound size={20} color={C.ink} />} title="I have a kitchen code" sub="Someone already started our kitchen" on={houseMode === 'join'} onPress={() => { haptic.select(); setHouseMode('join'); }} />
        <Choice testID="house-solo" icon={<User size={20} color={C.ink} />} title="Just me (for now)" sub="Party of one. Respect." on={houseMode === 'solo'} onPress={() => { haptic.select(); setHouseMode('solo'); }} />

        {houseMode === 'partner' && !household ? (
          <Animated.View entering={FadeInDown.springify().damping(16)} style={{ gap: 10, marginTop: 6 }}>
            <TextInput testID="onboarding-partner-name" value={partner} onChangeText={setPartner} placeholder="Their name" placeholderTextColor={C.inkFaint} autoCapitalize="words" autoCorrect={false} style={[inputStyle, { height: 54, borderRadius: 16, paddingHorizontal: 16, fontSize: 17 }]} />
          </Animated.View>
        ) : null}

        {houseMode === 'partner' && household ? (
          <Animated.View entering={FadeInDown.springify().damping(16)} className="mt-2 items-center rounded-3xl py-5" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} testID="onboarding-kitchen-code">
            <Txt label weight="extrabold" className="text-[12px]" style={{ color: C.inkSoft, letterSpacing: 1.4 }}>YOUR KITCHEN CODE</Txt>
            <Txt selectable display weight="extrabold" className="mt-1 text-[42px]" style={{ letterSpacing: 4 }}>{household.code}</Txt>
            <Txt weight="semibold" className="mt-1 px-6 text-center text-[13px]" style={{ color: C.inkSoft }}>
              {joined ? `${partnerFirst ?? 'Your partner'} is in! 🎉` : `${partnerFirst ?? 'They'} enter this in the app → “I have a code.”`}
            </Txt>
            <PressableScale testID="onboarding-send-code" onPress={() => void sendCode()} className="mt-3">
              <View className="flex-row items-center rounded-full px-5 py-3" style={{ backgroundColor: C.honey, gap: 8, borderWidth: 1, borderColor: C.hairline }}>
                <Share2 size={17} color={C.onHoney} />
                <Txt weight="extrabold" className="text-[15px]" style={{ color: C.onHoney }}>Text the code to {partnerFirst ?? 'them'}</Txt>
              </View>
            </PressableScale>
          </Animated.View>
        ) : null}

        {houseMode === 'join' ? (
          <Animated.View entering={FadeInDown.springify().damping(16)} style={{ marginTop: 6 }}>
            <TextInput testID="onboarding-code" value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="ABC-123" placeholderTextColor={C.inkFaint} autoCapitalize="characters" autoCorrect={false} maxLength={7} style={[inputStyle, { height: 58, borderRadius: 16, paddingHorizontal: 16, fontSize: 24, letterSpacing: 4, textAlign: 'center' }]} />
          </Animated.View>
        ) : null}
      </View>
    );
    const codeOk = code.replace(/[^A-Za-z0-9]/g, '').length === 6;
    footer =
      houseMode === 'partner' && !household
        ? primary(busy ? 'Setting the table…' : 'Start our kitchen', () => void startKitchen(), { loading: busy, testID: 'onboarding-start-kitchen' })
        : houseMode === 'join'
          ? primary(busy ? 'Joining…' : 'Join kitchen', () => void joinWithCode(), { disabled: !codeOk, loading: busy, testID: 'onboarding-join' })
          : primary(houseMode ? 'Next' : 'Pick one', next, { disabled: !houseMode });
  }

  if (step === 'taste') {
    body = (
      <View>
        <Heading eyebrow="HOW YOU EAT" title="Any eating style" hl="I should know?" />
        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
          {DIETS.map((d) => {
            const on = diets.includes(d.id);
            return (
              <PressableScale key={d.id} testID={`onboarding-diet-${d.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => { haptic.select(); setDiets(on ? diets.filter((x) => x !== d.id) : [...diets, d.id as Diet]); }}>
                <View className="flex-row items-center rounded-full px-3 py-2" style={{ gap: 5, backgroundColor: on ? C.ink : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
                  <Txt className="text-[14px]">{d.emoji}</Txt>
                  <Txt weight="extrabold" className="text-[13px]" style={{ color: on ? C.cream : C.ink }}>{d.label}</Txt>
                </View>
              </PressableScale>
            );
          })}
        </View>
        <Txt label weight="extrabold" className="mb-2 mt-6 text-[13px]" style={{ color: C.leafDark, letterSpacing: 1.2 }}>WRITE MY RECIPES IN</Txt>
        <View className="flex-row" style={{ gap: 8 }}>
          {LANGS.map((l) => (
            <PressableScale key={l.id} testID={`onboarding-lang-${l.id}`} accessibilityRole="radio" accessibilityState={{ checked: lang === l.id }} onPress={() => { haptic.select(); setLang(l.id); }} style={{ flex: 1 }}>
              <View className="h-11 items-center justify-center rounded-full" style={{ backgroundColor: lang === l.id ? C.honey : C.paper, borderWidth: 1.5, borderColor: lang === l.id ? C.ink : C.hairline }}>
                <Txt weight="extrabold" className="text-[13px]" style={{ color: lang === l.id ? C.onHoney : C.ink }}>{l.label}</Txt>
              </View>
            </PressableScale>
          ))}
        </View>
        <Txt className="mt-3 text-[12px]" style={{ color: C.inkSoft }}>Arabic or Spanish TikToks? I’ll read them either way.</Txt>
      </View>
    );
    footer = primary(diets.length ? `Got it — ${diets.length} style${diets.length === 1 ? '' : 's'}` : 'I eat everything 😋', next);
  }

  if (step === 'save') {
    const pasted = link.match(/https?:\/\/\S+/)?.[0] ?? '';
    body = newRecipe ? (
      <Animated.View entering={FadeInDown.springify().damping(12)} className="items-center">
        <Heading eyebrow="YOUR FIRST RECIPE 🎉" title="Saved." hl="That was easy." />
        <View className="w-full overflow-hidden rounded-3xl" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} testID="onboarding-saved-recipe">
          <RecipeImage source={{ uri: newRecipe.image }} style={{ width: '100%', height: 150 }} contentFit="cover" />
          <View className="p-4">
            <Txt display weight="bold" className="text-[22px] leading-[26px]">{newRecipe.title}</Txt>
            <Txt weight="semibold" className="mt-1 text-[13px]" style={{ color: C.inkSoft }}>{newRecipe.steps.length} steps · {newRecipe.ingredients.length} ingredients · {newRecipe.cookTime} min</Txt>
            <View className="mt-3 flex-row items-center justify-between">
              <Txt weight="extrabold" className="text-[14px]">Servings</Txt>
              <View className="flex-row items-center" style={{ gap: 12 }}>
                <PressableScale testID="onboarding-servings-minus" accessibilityLabel="Fewer servings" onPress={() => { haptic.select(); setServings(Math.max(1, (servings || newRecipe.servings) - 1)); }}>
                  <View className="h-9 w-9 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}><Minus size={16} color={C.ink} /></View>
                </PressableScale>
                <Txt display weight="bold" className="w-6 text-center text-[20px]">{servings || newRecipe.servings}</Txt>
                <PressableScale testID="onboarding-servings-plus" accessibilityLabel="More servings" onPress={() => { haptic.select(); setServings(Math.min(12, (servings || newRecipe.servings) + 1)); }}>
                  <View className="h-9 w-9 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}><PlusIcon size={16} color={C.ink} /></View>
                </PressableScale>
              </View>
            </View>
            {newRecipe.ingredients.slice(0, 3).map((ing) => {
              const k = (servings || newRecipe.servings) / Math.max(1, newRecipe.servings);
              const q = ing.qty ? Math.round(ing.qty * k * 100) / 100 : null;
              return <Txt key={ing.name} weight="semibold" className="mt-1.5 text-[14px]">• {q ? `${q} ${ing.unit} `.replace(/\s+/g, ' ') : ''}{ing.name}</Txt>;
            })}
            <Txt weight="semibold" className="mt-1.5 text-[12px]" style={{ color: C.inkSoft }}>Change servings and every amount updates.</Txt>
          </View>
        </View>
        <Txt weight="semibold" className="mt-4 text-center text-[14px]" style={{ color: C.inkSoft }}>Do this any time you see a dinner you like. Share → Honey, Dinner?</Txt>
      </Animated.View>
    ) : (
      <View>
        <Heading eyebrow="LET’S DO IT FOR REAL · 1 OF 3" title="Save your first" hl={plat === 'instagram' ? 'recipe from Instagram.' : 'recipe from TikTok.'} />
        {demo === 'running' ? (
          <Animated.View entering={FadeIn} className="mb-4 rounded-3xl p-4" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} testID="onboarding-demo-progress">
            <View className="flex-row items-center" style={{ gap: 10 }}>
              <AnimatedFridgeGenie size={44} mood="working" testID="onboarding-demo-genie" />
              <Txt weight="extrabold" className="flex-1 text-[15px]">{DEMO_STAGES[demoStage]}</Txt>
            </View>
            <View className="mt-3 h-2.5 overflow-hidden rounded-full" style={{ backgroundColor: C.creamDeep }}>
              <Animated.View style={[{ height: '100%', borderRadius: 999, backgroundColor: C.honey }, demoBar]} />
            </View>
          </Animated.View>
        ) : null}
        <View className="mb-3 flex-row self-center rounded-full p-1" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
          {(['tiktok', 'instagram'] as const).map((k) => (
            <PressableScale key={k} testID={`onboarding-plat-${k}`} accessibilityRole="tab" accessibilityState={{ selected: plat === k }} onPress={() => { haptic.select(); setPlat(k); }}>
              <View className="rounded-full px-5 py-2" style={{ backgroundColor: plat === k ? C.ink : 'transparent' }}>
                <Txt weight="extrabold" className="text-[14px]" style={{ color: plat === k ? C.cream : C.ink }}>{k === 'tiktok' ? 'TikTok' : 'Instagram'}</Txt>
              </View>
            </PressableScale>
          ))}
        </View>
        <ShareVideo key={plat} platform={plat} />
        <View className="mt-4 w-full" style={{ gap: 10 }}>
          {SHARE_STEPS[plat].map((t, i) => (
            <View key={t} className="flex-row items-start" style={{ gap: 10 }}>
              <View className="mt-0.5 h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: i === 3 ? C.honey : C.ink }}><Txt weight="extrabold" style={{ color: i === 3 ? C.onHoney : C.cream, fontSize: 12 }}>{i === 3 ? '★' : i + 1}</Txt></View>
              <Txt weight="semibold" className="flex-1 text-[14px] leading-[20px]" style={{ color: i === 3 ? C.inkSoft : C.ink }}>{t}</Txt>
            </View>
          ))}
        </View>
        <PressableScale testID="onboarding-how-add" accessibilityRole="button" accessibilityLabel="How to add Honey, Dinner? to the share menu" onPress={() => go('addapp')}>
          <Txt weight="extrabold" className="mt-4 text-[14px]" style={{ color: C.leafDark, textDecorationLine: 'underline' }}>Don’t see Honey, Dinner? in the share menu? Watch how ›</Txt>
        </PressableScale>
        <Txt label weight="extrabold" className="mb-2 mt-5 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1.2 }}>OR PASTE A LINK</Txt>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <TextInput testID="onboarding-link" value={link} onChangeText={setLink} placeholder="tiktok.com/… or instagram.com/…" placeholderTextColor={C.inkFaint} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={[inputStyle, { flex: 1, height: 50, borderRadius: 16, paddingHorizontal: 14, fontSize: 15 }]} />
          <PressableScale testID="onboarding-grab-link" accessibilityRole="button" accessibilityLabel="Grab this recipe" disabled={!pasted} onPress={() => { haptic.tap(); router.push({ pathname: '/import-loading', params: { kind: 'link', url: pasted } }); }}>
            <View className="h-[50px] w-[50px] items-center justify-center rounded-2xl" style={{ backgroundColor: pasted ? C.honey : C.paper, borderWidth: 1, borderColor: C.hairline }}><Link2 size={20} color={C.ink} /></View>
          </PressableScale>
        </View>
      </View>
    );
    footer = newRecipe
      ? primary('Next', next, { testID: 'onboarding-save-next' })
      : (
        <View style={{ gap: 4 }}>
          {primary(plat === 'tiktok' ? 'Open TikTok' : 'Open Instagram', () => { haptic.tap(); const app = plat === 'tiktok' ? 'snssdk1233://' : 'instagram://'; const web = plat === 'tiktok' ? 'https://www.tiktok.com/search?q=easy%20dinner%20recipe' : 'https://www.instagram.com/explore/tags/dinnerrecipe/'; void Linking.openURL(app).catch(() => Linking.openURL(web)); }, { testID: 'onboarding-open-app' })}
          {secondary('Not now — show me a quick demo', runDemo, 'onboarding-demo-import')}
        </View>
      );
  }

  if (step === 'addapp') {
    body = (
      <View>
        <Heading eyebrow="ONE-TIME SETUP" title="Add Honey, Dinner?" hl="to your share sheet." />
        <ShareVideo platform="add" />
        <View className="mt-4 w-full" style={{ gap: 10 }} testID="onboarding-addapp-steps">
          {ADD_TO_SHARE_STEPS.map((t, i) => (
            <View key={t} className="flex-row items-start" style={{ gap: 10 }}>
              <View className="mt-0.5 h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: C.ink }}><Txt weight="extrabold" style={{ color: C.cream, fontSize: 12 }}>{i + 1}</Txt></View>
              <Txt weight="semibold" className="flex-1 text-[14px] leading-[20px]">{t}</Txt>
            </View>
          ))}
        </View>
        <Txt weight="semibold" className="mt-4 text-[13px]" style={{ color: C.inkSoft }}>You only do this once. iPhone remembers it for every app.</Txt>
      </View>
    );
    footer = (
      <View style={{ gap: 4 }}>
        {primary('Done, it’s in my share sheet', next, { testID: 'onboarding-addapp-done' })}
        {secondary('Skip, I already see it', next, 'onboarding-addapp-skip')}
      </View>
    );
  }

  if (step === 'scan') {
    body = scannedCount ? (
      <Animated.View entering={FadeInDown.springify().damping(12)}>
        <Heading eyebrow="KITCHEN STOCKED 🧊" title={`${scannedCount} things`} hl="in the kitchen." />
        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
          {pantry.slice(0, 12).map((p) => (
            <View key={p.id} className="rounded-full px-3 py-2" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}><Txt weight="bold" className="text-[13px]">{p.emoji ?? '🥫'} {p.name}</Txt></View>
          ))}
        </View>
        <Txt weight="semibold" className="mt-4 text-[14px]" style={{ color: C.inkSoft }}>I guessed expiry dates. I’ll nag you (nicely) before anything goes off.</Txt>
      </Animated.View>
    ) : (
      <View>
        <Heading eyebrow="LET’S DO IT FOR REAL · 2 OF 3" title="Show me" hl="your fridge." />
        <View style={{ gap: 12 }}>
          <Choice testID="onboarding-scan-fridge" icon={<Camera size={20} color={C.ink} />} title="Snap the fridge" sub="Door open, one photo. I’ll spot what’s there." on={false} onPress={() => { haptic.tap(); router.push({ pathname: '/scan', params: { mode: 'fridge' } }); }} />
          <Choice testID="onboarding-scan-receipt" icon={<Receipt size={20} color={C.ink} />} title="Scan a grocery receipt" sub="I speak fluent “BNLS SKNLS CHKN BRST.”" on={false} onPress={() => { haptic.tap(); router.push({ pathname: '/scan', params: { mode: 'receipt' } }); }} />
        </View>
      </View>
    );
    footer = scannedCount ? primary('Next: dinner magic ✨', next, { testID: 'onboarding-scan-next' }) : secondary('Not near my fridge — skip', next, 'onboarding-skip-scan');
  }

  if (step === 'genie') {
    body = (
      <View>
        <Heading eyebrow="LET’S DO IT FOR REAL · 3 OF 3" title="“What can I make?”" hl="Watch this." />
        {!idea ? (
          <View className="items-center py-4">
            <AnimatedFridgeGenie size={130} mood={genie.isPending ? 'working' : 'idle'} testID="onboarding-genie-thinking" />
            <Txt weight="semibold" className="mt-3 text-center text-[14px]" style={{ color: C.inkSoft }}>
              {genie.isPending ? 'Rummaging through your fridge…' : pantry.length ? `I’ll use what you have${diets.length ? ' and stick to your eating style' : ''}.` : 'No fridge scan? I’ll improvise with pantry basics.'}
            </Txt>
          </View>
        ) : (
          <Animated.View entering={FadeInDown.springify().damping(12)} className="rounded-3xl p-4" style={{ backgroundColor: C.honey, borderWidth: 1, borderColor: C.hairline }} testID="onboarding-genie-idea">
            <Txt label weight="extrabold" className="text-[12px]" style={{ color: C.onHoney, letterSpacing: 1 }}>{idea.cookTime} MIN · {idea.tags.slice(0, 2).join(' · ').toUpperCase()}</Txt>
            <Txt display weight="bold" className="mt-1 text-[24px] leading-[28px]" style={{ color: C.onHoney }}>{idea.title}</Txt>
            <Txt weight="semibold" className="mt-2 text-[14px] leading-[20px]" style={{ color: C.onHoney }}>{idea.blurb}</Txt>
            {idea.uses.length ? <Txt weight="bold" className="mt-3 text-[13px]" style={{ color: C.onHoney }}>Uses your {idea.uses.slice(0, 3).join(', ')}</Txt> : null}
          </Animated.View>
        )}
      </View>
    );
    footer = !idea
      ? (
        <View style={{ gap: 4 }}>
          {primary(genie.isPending ? 'Thinking…' : 'Make me dinner ✨', () => genie.mutate(), { loading: genie.isPending, testID: 'onboarding-ask-genie' })}
          {secondary('Skip', next, 'onboarding-skip-genie')}
        </View>
      )
      : ideaSaved
        ? primary('Next', next, { testID: 'onboarding-genie-next' })
        : (
          <View style={{ gap: 4 }}>
            {primary('Make it tonight 🍽️', () => { const id = useApp.getState().saveRecipe(ideaToDraft(idea), false); useApp.getState().lockTonight(id); haptic.success(); setIdeaSaved(true); celebrate(); void askForReviewOnce(1800); }, { testID: 'onboarding-lock-idea' })}
            {secondary('Another idea', () => { setIdea(null); genie.mutate(); }, 'onboarding-another-idea')}
          </View>
        );
  }

  if (step === 'nudges') {
    body = (
      <View className="items-center">
        <Heading eyebrow="ONE LAST THING" title="Can I give you" hl="a little nudge?" />
        <NudgePreview quip={genieSays.nudges} />
      </View>
    );
    footer = (
      <View style={{ gap: 4 }}>
        {primary('Yes, nudge me', () => void askNudges(), { testID: 'onboarding-allow-nudges' })}
        {secondary('Maybe later', () => { setExpiryNudges(false); next(); }, 'onboarding-skip-nudges')}
      </View>
    );
  }

  if (step === 'ready') {
    body = (
      <View className="flex-1 items-center justify-center">
        <AnimatedFridgeGenie size={150} mood="working" testID="onboarding-ready-genie" />
        <Txt display weight="bold" className="mt-6 text-center text-[34px] leading-[38px]">You’re all set,</Txt>
        <View className="mt-1"><Highlight style={{ fontSize: 34, lineHeight: 37 }}>{first}.</Highlight></View>
        <View className="mt-6 w-full" style={{ gap: 8 }}>
          {[
            household ? `✅ Kitchen ${household.code}${partnerFirst ? ` with ${partnerFirst}` : ''}` : houseMode === 'solo' ? '✅ Party of one (invite anyone later in Profile)' : '✅ Household set',
            diets.length ? `✅ Cooking ${diets.map((d) => DIETS.find((x) => x.id === d)?.label).join(' + ')}` : '✅ Eating everything (bold)',
            newRecipe ? `✅ First recipe saved: ${newRecipe.title}` : '✅ Share from TikTok & Instagram ready',
            scannedCount ? `✅ ${scannedCount} things in your kitchen` : '✅ Scan anytime: + → Scan',
            ideaSaved && idea ? `✅ Tonight: ${idea.title}` : '✅ Genie on standby',
            ...(goals.includes('waste') ? ['✅ I’ll warn you before food goes off'] : []),
          ].map((t) => (
            <Txt key={t} weight="bold" className="text-center text-[15px]">{t}</Txt>
          ))}
        </View>
      </View>
    );
    footer = primary('Let’s cook something 🔥', finish, { testID: 'onboarding-finish' });
  }

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream, paddingTop: insets.top + 6 }} testID="onboarding-screen">
      {/* top bar: back + progress + skip */}
      <View className="flex-row items-center px-5" style={{ gap: 12, height: 44 }}>
        {idx > 0 && step !== 'ready' ? (
          <PressableScale testID="onboarding-back" accessibilityLabel="Back" onPress={back}>
            <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: C.paper }}><ArrowLeft size={19} color={C.ink} /></View>
          </PressableScale>
        ) : <View style={{ width: 40 }} />}
        <View className="flex-1 flex-row" style={{ gap: 4 }} accessible accessibilityLabel={`Step ${idx + 1} of ${STEPS.length}`} testID="onboarding-progress">
          {STEPS.map((s, i) => <Seg key={s} filled={i <= idx} />)}
        </View>
        {idx >= STEPS.indexOf('save') && step !== 'ready' && step !== 'household' && step !== 'nudges' && step !== 'plus' ? (
          <PressableScale testID="onboarding-skip" accessibilityLabel="Skip the tour" onPress={() => go('household')}>
            <Txt weight="bold" className="px-1 text-[14px]" style={{ color: C.inkSoft }}>Skip</Txt>
          </PressableScale>
        ) : <View style={{ width: 40 }} />}
      </View>

      <KeyboardAwareScrollView bottomOffset={130} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <Animated.View key={step} entering={reduced ? undefined : FadeInRight.springify().damping(18)} exiting={reduced ? undefined : FadeOutLeft.duration(140)} style={{ flexGrow: 1 }}>
          {body}
        </Animated.View>
      </KeyboardAwareScrollView>

      {/* FridgeGenie's note is pinned just above the buttons (and rides above the keyboard),
          so it's always on screen no matter how far the page is scrolled. */}
      {step === 'nudges' ? null /* NudgePreview shows its own smaller note */ : (
        <KeyboardStickyView offset={{ closed: 0, opened: footerH }} style={{ zIndex: 5 }}>
          <View pointerEvents="none" style={{ paddingHorizontal: 18, paddingRight: 46, paddingTop: 6, paddingBottom: 10 }}>
            <GenieBubble key={`g-${step}-${genieSays[step].length}`} testID="onboarding-genie-says" text={genieSays[step]} delay={450} />
          </View>
        </KeyboardStickyView>
      )}
      <View onLayout={(e) => setFooterH(e.nativeEvent.layout.height)} style={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 18) + 6, gap: 12, borderTopWidth: 0.5, borderTopColor: C.hairline, backgroundColor: C.cream }}>
        {footer}
      </View>
      <Confetti burst={burst} />
    </View>
  );
}

function Seg({ filled }: { filled: boolean }) {
  const { C } = useTheme();
  const style = useAnimatedStyle(() => ({ opacity: withSpring(filled ? 1 : 0.25) }));
  return <Animated.View style={[{ flex: 1, height: 5, borderRadius: 3, backgroundColor: C.ink }, style]} />;
}

