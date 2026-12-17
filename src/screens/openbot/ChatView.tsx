/**
 * One conversation with a Bot.
 *
 * The person's messages are right-aligned bubbles; the Bot's replies are
 * full-width markdown with no bubble, which reads better for long answers.
 * OpenBot gives token clients no streaming, so a reply arrives whole: while it
 * is on the way a status pill floats above the composer with a running timer.
 * A turn that needs the person's approval shows as a card above the composer
 * instead of in the thread, so it can't scroll out of sight.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { LoadingSpinner } from '../../components/LoadingSpinner';
import { LucideIcon } from '../../components/LucideIcon';
import { BotAvatar } from './BotAvatar';
import { SubsystemDock } from '../../components/SubsystemGraph/SubsystemDock';
import { BotMarkdown } from './BotMarkdown';
import { MetricsCard, TableCard, metricCards, tableCards } from './DataCards';
import { OptionListCard, optionLists } from './OptionList';
import { SessionsPanel } from './SessionsPanel';
import type { ChatSessions } from './SessionsPanel';
import { useBotShowing } from './botShowing';
import type { BotShowing, OpenShowing } from './botShowing';
import { awaitedBots, clockTime, elapsedLabel, progressLabel, replySteps } from './types';
import type { OpenBotBot, OpenBotMessage, ReplyStep } from './types';

/** Closer to the end than this still counts as reading the latest message. */
const AT_END_SLACK = 48;
/** How long the opening screen takes to clear once the first question is sent. */
const CLEARING_MS = 1100;
/** How long that question then takes to rise to the top of the thread. */
const RISING_MS = 520;
/** The gap the handed-over question keeps above the composer, with room for its Sent mark. */
const HANDED_GAP = 32;
const TOUCH_TARGET = 44;

interface ChatViewProps {
  bot: OpenBotBot;
  messages: OpenBotMessage[];
  isLoading?: boolean;
  onSend: (text: string) => void;
  onRetry?: (message: OpenBotMessage) => void;
  /** Stop waiting for the reply being worked on. Given, the send button becomes Stop while the Bot works. */
  onStop?: () => void;
  /** Questions offered before the first one is asked. Tapping one sends it. */
  suggestions?: string[];
  /**
   * Other Bots that may answer in this conversation, to put a description to
   * the name when one does.
   */
  experts?: OpenBotBot[];
  /** Open the pending approval where it can be answered. */
  onReviewApproval?: () => void;
  onBack?: () => void;
  /**
   * What this conversation is called, at the top. Without it the conversation
   * goes by the first thing the person said in it.
   */
  title?: string;
  /**
   * The person's other conversations. Given, the header carries a button that
   * slides them in from the left, in place of Back.
   */
  sessions?: ChatSessions;
  /** The screen sits above a tab bar, which already clears the bottom of the device. */
  aboveTabBar?: boolean;
  /**
   * Start with the model from the latest reply that shows one already open, at
   * this stop. Without it a model opens only when its reply lands, or on a tap.
   */
  initialStop?: number;
}

/** Re-renders once a second while `active`, for the working timer. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

export function ChatView({
  bot,
  messages,
  isLoading,
  onSend,
  onRetry,
  onStop,
  suggestions,
  experts,
  onReviewApproval,
  onBack,
  title,
  sessions,
  aboveTabBar,
  initialStop,
}: ChatViewProps) {
  const { theme } = useTheme();
  const deviceInsets = useSafeAreaInsets();
  const insets = aboveTabBar ? { ...deviceInsets, bottom: 0 } : deviceInsets;
  const scrollRef = useRef<ScrollView>(null);
  const atEndRef = useRef(true);
  const [atEnd, setAtEnd] = useState(true);
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const last = messages[messages.length - 1];
  const lastMine = last?.role === 'user' ? last : undefined;
  const working = lastMine?.state === 'queued' || lastMine?.state === 'running';
  // The Bot handed the question to another Bot whose answer has not landed yet.
  const awaited = awaitedBots(messages);
  const waiting = !working && awaited.length > 0;
  const needsApproval = lastMine?.state === 'accepted';
  const now = useNow(working);
  // What the Bot is doing mid-turn: the tool it is on, and its reply as far as it has got.
  const doing = working ? progressLabel(lastMine?.progress) : null;
  const soFar = working ? lastMine?.progress?.text : undefined;
  const thread: OpenBotMessage[] = soFar
    ? [...messages, { id: 'reply-so-far', role: 'assistant', content: soFar }]
    : messages;
  const canSend = draft.trim().length > 0 && !working;

  // The top of the screen names the conversation. The Bot's face is kept for
  // where it is doing something: the pill while it works, and a new conversation.
  const heading =
    title ??
    messages
      .find((message) => message.role === 'user')
      ?.content.trim()
      .split('\n')[0] ??
    'New conversation';
  const [sessionsOpen, setSessionsOpen] = useState(false);

  // The model takes a share of this screen's own height, which is not the
  // window's when the chat is one pane of several.
  const windowSize = useWindowDimensions();
  const [screen, setScreen] = useState({
    width: windowSize.width,
    height: windowSize.height,
  });
  // A wide screen (a tablet) has room for the model to run left to right.
  const wide = screen.width >= 540;
  // What the Bot is showing sits under the thread. While it is open the
  // composer shrinks to a button on it; writing folds the model to one row.
  const {
    showings,
    current: shown,
    open: openShowing,
    goTo,
    setFolded,
  } = useBotShowing(messages, working, initialStop, wide ? 'horizontal' : 'vertical');

  const inputRef = useRef<TextInput>(null);
  const modelOpen = Boolean(shown?.graph) && !shown?.collapsed;
  const composerSize = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(composerSize, {
      toValue: modelOpen ? 0 : 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [composerSize, modelOpen]);
  // Opening the model takes room from the thread. If the person was reading
  // the end, keep them there once the model has finished growing.
  useEffect(() => {
    if (!modelOpen || !atEndRef.current) return;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 340);
    return () => clearTimeout(timer);
  }, [modelOpen]);
  const write = () => {
    setFolded(true);
    inputRef.current?.focus();
  };
  const show = (showing: BotShowing, at: number) => {
    inputRef.current?.blur();
    openShowing(showing, at);
  };

  // The first question of a conversation is handed over where the person can
  // see it: it waits above the composer, marked sent, while the opening screen
  // clears, then rises to where the thread shows it.
  const [handing, setHanding] = useState<string | null>(null);
  const [fillHeight, setFillHeight] = useState(0);
  const [handedHeight, setHandedHeight] = useState(0);
  const clearing = useRef(new Animated.Value(0)).current;
  const rising = useRef(new Animated.Value(0)).current;
  const stillRef = useRef(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      stillRef.current = still;
    });
  }, []);
  useEffect(() => {
    if (handing === null) return;
    clearing.setValue(0);
    rising.setValue(0);
    const run = Animated.sequence([
      Animated.timing(clearing, {
        toValue: 1,
        duration: CLEARING_MS,
        useNativeDriver: true,
      }),
      Animated.timing(rising, {
        toValue: 1,
        duration: RISING_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    run.start(({ finished }) => {
      if (finished) setHanding(null);
    });
    return () => run.stop();
  }, [handing, clearing, rising]);
  const opening = messages.length === 0 || handing !== null;

  /** Sends, and starts the hand-off when this is the conversation's first question. */
  const ask = (content: string) => {
    if (messages.length === 0 && !stillRef.current) setHanding(content);
    onSend(content);
    atEndRef.current = true;
    setAtEnd(true);
  };

  /** An option the Bot offered, sent as the person's own message. A draft is left alone. */
  const pick = (message: string) => {
    if (working) return;
    ask(message);
  };

  const send = () => {
    if (!canSend) return;
    ask(draft.trim());
    setDraft('');
    // Sending always brings the thread back to the latest message.
    atEndRef.current = true;
    setAtEnd(true);
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const next = contentSize.height - layoutMeasurement.height - contentOffset.y <= AT_END_SLACK;
    atEndRef.current = next;
    if (next !== atEnd) setAtEnd(next);
  };

  const copy = async (message: OpenBotMessage) => {
    await Clipboard.setStringAsync(message.content);
    setCopiedId(message.id);
    setTimeout(() => setCopiedId((current) => (current === message.id ? null : current)), 1500);
  };

  const glass = {
    backgroundColor: theme.colors.backgroundSecondary,
    borderColor: theme.colors.border,
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setScreen((current) =>
          current.width === width && current.height === height ? current : { width, height },
        );
      }}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            borderBottomColor: theme.colors.border,
          },
        ]}
      >
        {sessions ? (
          <TouchableOpacity
            onPress={() => {
              inputRef.current?.blur();
              sessions.onShow?.();
              setSessionsOpen(true);
            }}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Conversations"
          >
            <LucideIcon name="PanelLeft" size={22} color={theme.colors.text} />
          </TouchableOpacity>
        ) : onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.headerButton} accessibilityLabel="Back">
            <LucideIcon name="ChevronLeft" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        ) : null}
        <View style={styles.headerText}>
          <Text style={[styles.headerName, { color: theme.colors.text }]} numberOfLines={1}>
            {heading}
          </Text>
          <Text style={[styles.headerSub, { color: theme.colors.textSecondary }]} numberOfLines={1}>
            {bot.name}
          </Text>
        </View>
      </View>

      <View
        style={styles.fill}
        onLayout={(event) => setFillHeight(event.nativeEvent.layout.height)}
      >
        {isLoading ? (
          <View style={styles.centered}>
            <LoadingSpinner size="large" color={theme.colors.primary} />
          </View>
        ) : opening ? (
          <Animated.View
            style={[
              styles.centered,
              {
                opacity: clearing.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0],
                }),
              },
            ]}
            pointerEvents={handing === null ? 'auto' : 'none'}
          >
            <BotAvatar
              id={bot.id}
              name={bot.name}
              size={72}
              expression={handing === null ? 'happy' : 'talking'}
              animated
            />
            <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
              Start a conversation with {bot.name}
            </Text>
            {bot.description ? (
              <Text style={[styles.emptyBody, { color: theme.colors.textSecondary }]}>
                {bot.description}
              </Text>
            ) : null}
            {suggestions?.length ? (
              <View style={styles.suggestions}>
                {suggestions.map((question) => (
                  <TouchableOpacity
                    key={question}
                    style={[styles.suggestion, { borderColor: theme.colors.border }]}
                    onPress={() => ask(question)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.suggestionText, { color: theme.colors.text }]}>
                      {question}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.thread}
            onScroll={onScroll}
            scrollEventThrottle={32}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              // Follow new messages only while the person is reading the end.
              if (atEndRef.current) scrollRef.current?.scrollToEnd({ animated: false });
            }}
          >
            {thread.map((message, index) => {
              const next = thread[index + 1];
              if (message.role === 'user') {
                const grouped = next?.role === 'user';
                return (
                  <View key={message.id} style={[styles.mine, { marginBottom: grouped ? 4 : 20 }]}>
                    <View style={[styles.bubble, { backgroundColor: theme.colors.surface }]}>
                      <Text style={[styles.bubbleText, { color: theme.colors.text }]}>
                        {message.content}
                      </Text>
                    </View>
                    {message.state === 'failed' ? (
                      <TouchableOpacity
                        style={styles.meta}
                        onPress={() => onRetry?.(message)}
                        disabled={!onRetry}
                        hitSlop={10}
                      >
                        <Text style={[styles.metaText, { color: theme.colors.error }]}>
                          {message.stopped ? 'Stopped' : 'Not delivered'}
                          {onRetry ? ' · Tap to retry' : ''}
                        </Text>
                      </TouchableOpacity>
                    ) : !grouped && message.createdAt ? (
                      <View style={styles.meta}>
                        <Text style={[styles.metaText, { color: theme.colors.textMuted }]}>
                          {clockTime(message.createdAt)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              }

              const copied = copiedId === message.id;
              const showing = showings.get(message.id);
              return (
                <View key={message.id} style={styles.theirs}>
                  {message.answeredBy ? (
                    <View style={styles.expert}>
                      <BotAvatar id={message.answeredBy.id} size={24} />
                      <Text style={[styles.expertName, { color: theme.colors.text }]}>
                        {message.answeredBy.name ??
                          experts?.find((bot) => bot.id === message.answeredBy?.id)?.name ??
                          'An expert'}
                      </Text>
                    </View>
                  ) : null}
                  <StepsLine steps={replySteps(message.toolCalls)} />
                  <BotMarkdown>{message.content}</BotMarkdown>
                  {showing ? (
                    <ShowingCard
                      showing={showing}
                      open={shown?.showing.messageId === message.id ? shown : null}
                      onShow={(at) => show(showing, at)}
                    />
                  ) : null}
                  {metricCards(message.toolCalls).map((card) => (
                    <MetricsCard key={card.id} card={card} />
                  ))}
                  {tableCards(message.toolCalls).map((card) => (
                    <TableCard key={card.id} card={card} />
                  ))}
                  {optionLists(message.toolCalls).map((list) => (
                    <OptionListCard key={list.id} list={list} onPick={pick} disabled={working} />
                  ))}
                  <View style={styles.meta}>
                    <TouchableOpacity
                      style={styles.metaButton}
                      onPress={() => copy(message)}
                      hitSlop={10}
                      accessibilityLabel="Copy reply"
                    >
                      <LucideIcon
                        name={copied ? 'Check' : 'Copy'}
                        size={14}
                        color={copied ? theme.colors.success : theme.colors.textMuted}
                      />
                      {copied ? (
                        <Text style={[styles.metaText, { color: theme.colors.success }]}>
                          Copied
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                    {message.createdAt ? (
                      <Text style={[styles.metaText, { color: theme.colors.textMuted }]}>
                        {clockTime(message.createdAt)}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
            {/* Room for the floating status pill, so it never covers the last line. */}
            {working || waiting ? <View style={styles.pillSpacer} /> : null}
          </ScrollView>
        )}

        {handing !== null ? (
          <Animated.View
            style={[
              styles.handed,
              {
                transform: [
                  {
                    translateY: rising.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -Math.max(0, fillHeight - handedHeight - HANDED_GAP - 16)],
                    }),
                  },
                ],
              },
            ]}
            onLayout={(event) => setHandedHeight(event.nativeEvent.layout.height)}
            pointerEvents="none"
          >
            <View style={[styles.bubble, { backgroundColor: theme.colors.surface }]}>
              <Text style={[styles.bubbleText, { color: theme.colors.text }]}>{handing}</Text>
            </View>
            <Animated.Text
              style={[
                styles.handedSent,
                {
                  color: theme.colors.textSecondary,
                  opacity: rising.interpolate({
                    inputRange: [0, 0.4],
                    outputRange: [1, 0],
                    extrapolate: 'clamp',
                  }),
                },
              ]}
            >
              ✓ Sent
            </Animated.Text>
          </Animated.View>
        ) : null}

        <View
          style={[styles.floating, handing === null ? null : styles.hidden]}
          pointerEvents="box-none"
        >
          {waiting ? (
            <View style={[styles.pill, glass]}>
              <BotAvatar
                // The hand-off gives a name; the face is seeded by id when the Bot is known.
                id={experts?.find((each) => each.name === awaited[0])?.id ?? awaited[0]}
                size={22}
                expression="thinking"
                animated
                onCard
              />
              <Text style={[styles.pillText, { color: theme.colors.text }]} numberOfLines={1}>
                Asked {awaited.join(', ')}
              </Text>
            </View>
          ) : null}
          {working ? (
            <View style={[styles.pill, glass]}>
              <BotAvatar id={bot.id} size={22} expression="thinking" animated onCard />
              <Text
                style={[styles.pillText, styles.pillDoing, { color: theme.colors.text }]}
                numberOfLines={1}
              >
                {lastMine?.state === 'queued' ? 'Sending' : (doing ?? 'Thinking')}
              </Text>
              {lastMine?.state === 'running' && lastMine.createdAt ? (
                <Text style={[styles.pillTime, { color: theme.colors.textSecondary }]}>
                  {elapsedLabel(lastMine.createdAt, now)}
                </Text>
              ) : null}
            </View>
          ) : null}
          {!atEnd ? (
            <TouchableOpacity
              style={[styles.jump, glass]}
              onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
              accessibilityLabel="Scroll to latest"
            >
              <LucideIcon name="ArrowDown" size={18} color={theme.colors.text} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {shown?.graph ? (
        <SubsystemDock
          key={shown.showing.messageId}
          graph={shown.graph}
          title={shown.showing.title}
          steps={shown.showing.steps}
          activeIndex={shown.activeIndex}
          onChangeIndex={goTo}
          following={shown.following}
          collapsed={shown.collapsed}
          onToggleCollapsed={() => {
            if (shown.collapsed) inputRef.current?.blur();
            setFolded(!shown.collapsed);
          }}
          graphHeight={Math.round(Math.min(440, Math.max(280, screen.height * 0.48)))}
          edge="top"
          accessory={
            <TouchableOpacity
              style={[styles.write, { backgroundColor: theme.colors.primary }]}
              onPress={write}
              accessibilityRole="button"
              accessibilityLabel="Write a message"
            >
              <LucideIcon name="Pencil" size={18} color={theme.colors.background} />
            </TouchableOpacity>
          }
        />
      ) : shown?.failed ? (
        <Text style={[styles.showingFailed, { color: theme.colors.textMuted }]}>
          This model could not be drawn.
        </Text>
      ) : null}

      {needsApproval ? (
        <View
          style={[
            styles.approval,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.approvalEyebrow}>
            <LucideIcon name="ShieldAlert" size={14} color={theme.colors.warning} />
            <Text style={[styles.eyebrowText, { color: theme.colors.warning }]}>
              APPROVAL NEEDED
            </Text>
          </View>
          <Text style={[styles.approvalTitle, { color: theme.colors.text }]}>
            {bot.name} is waiting on you
          </Text>
          <Text style={[styles.approvalBody, { color: theme.colors.textSecondary }]}>
            This step needs your go-ahead before {bot.name} continues.
          </Text>
          {onReviewApproval ? (
            <TouchableOpacity
              style={[styles.approvalButton, { backgroundColor: theme.colors.primary }]}
              onPress={onReviewApproval}
            >
              <Text style={[styles.approvalButtonText, { color: theme.colors.background }]}>
                Review request
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <Animated.View
        pointerEvents={modelOpen ? 'none' : 'auto'}
        style={{
          overflow: 'hidden',
          opacity: composerSize,
          // Tall enough for the composer at its fullest; it only limits while closing.
          maxHeight: composerSize.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 240],
          }),
        }}
      >
        <View style={[styles.composerDock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={[styles.composer, glass]}>
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: theme.colors.text }]}
              placeholder={
                needsApproval ? 'Send a message to redirect instead' : `Message ${bot.name}`
              }
              placeholderTextColor={theme.colors.textMuted}
              value={draft}
              onChangeText={setDraft}
              multiline
              // The web textarea starts two rows tall; native sizes to its content.
              {...(Platform.OS === 'web' ? { numberOfLines: 1 } : null)}
              maxLength={16000}
            />
            {working && onStop ? (
              <TouchableOpacity
                style={styles.sendTarget}
                onPress={onStop}
                accessibilityLabel="Stop waiting for the reply"
              >
                <View style={[styles.send, { backgroundColor: theme.colors.primary }]}>
                  <LucideIcon name="Square" size={13} color={theme.colors.background} />
                </View>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.sendTarget}
                onPress={send}
                disabled={!canSend}
                accessibilityLabel="Send"
              >
                <View
                  style={[
                    styles.send,
                    {
                      backgroundColor: canSend ? theme.colors.primary : theme.colors.muted,
                    },
                  ]}
                >
                  <LucideIcon
                    name="ArrowUp"
                    size={18}
                    color={canSend ? theme.colors.background : theme.colors.textMuted}
                  />
                </View>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Animated.View>
      {/* With the composer away, the model still clears the home indicator. */}
      {modelOpen ? <View style={{ height: insets.bottom }} /> : null}
      {sessions ? (
        <SessionsPanel
          {...sessions}
          open={sessionsOpen}
          onClose={() => setSessionsOpen(false)}
          aboveTabBar={aboveTabBar}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** Above a reply: how many things the Bot did on the way to it. Opens to name each one. */
function StepsLine({ steps }: { steps: ReplyStep[] }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  if (steps.length === 0) return null;
  return (
    <View style={styles.steps}>
      <TouchableOpacity
        style={styles.stepsHead}
        onPress={() => setOpen(!open)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={[styles.stepText, { color: theme.colors.textMuted }]}>
          {steps.length === 1 ? '1 step' : `${steps.length} steps`}
        </Text>
        <LucideIcon
          name={open ? 'ChevronDown' : 'ChevronRight'}
          size={14}
          color={theme.colors.textMuted}
        />
      </TouchableOpacity>
      {open
        ? steps.map((step) => (
            <Text
              key={step.id}
              style={[styles.stepText, { color: theme.colors.textMuted }]}
              numberOfLines={1}
            >
              {step.label}
              {step.detail ? <Text style={styles.stepDetail}> {step.detail}</Text> : null}
            </Text>
          ))
        : null}
    </View>
  );
}

/** Under a reply: the model it showed and the stops of its walkthrough, each tappable. */
function ShowingCard({
  showing,
  open,
  onShow,
}: {
  showing: BotShowing;
  /** Set while this is the showing on screen. */
  open: OpenShowing | null;
  onShow: (stepIndex: number) => void;
}) {
  const { theme } = useTheme();
  const visible = open !== null && !open.collapsed;
  return (
    <View style={[styles.showing, { borderColor: theme.colors.border }]}>
      <TouchableOpacity
        style={styles.showingHead}
        onPress={() => onShow(open?.activeIndex ?? 0)}
        accessibilityRole="button"
        accessibilityLabel={`Show ${showing.title}`}
      >
        <LucideIcon name="Workflow" size={16} color={theme.colors.primary} />
        <Text style={[styles.showingTitle, { color: theme.colors.text }]} numberOfLines={1}>
          {showing.title}
        </Text>
        <Text
          style={[
            styles.showingAction,
            { color: visible ? theme.colors.textMuted : theme.colors.accent },
          ]}
        >
          {visible ? 'Showing' : 'Show'}
        </Text>
      </TouchableOpacity>
      {showing.steps.map((step, index) => (
        <TouchableOpacity
          key={step.id}
          style={[
            styles.stop,
            {
              borderLeftColor:
                open?.activeIndex === index ? theme.colors.primary : theme.colors.border,
            },
          ]}
          onPress={() => onShow(index)}
          accessibilityRole="button"
        >
          <Text style={[styles.stopTitle, { color: theme.colors.text }]}>{step.title}</Text>
          {step.body ? (
            <Text style={[styles.stopBody, { color: theme.colors.textSecondary }]}>
              {step.body}
            </Text>
          ) : null}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  showing: {
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingVertical: 4,
  },
  showingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  showingTitle: { flex: 1, fontSize: 15, fontWeight: '600' },
  showingAction: { fontSize: 14, fontWeight: '600' },
  stop: {
    marginHorizontal: 12,
    marginBottom: 8,
    paddingLeft: 10,
    borderLeftWidth: 3,
    gap: 2,
  },
  stopTitle: { fontSize: 15, fontWeight: '600' },
  stopBody: { fontSize: 14, lineHeight: 20 },
  expert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  expertName: { fontSize: 14, fontWeight: '600' },
  suggestions: { alignSelf: 'stretch', gap: 8, marginTop: 14 },
  suggestion: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  suggestionText: { fontSize: 15, lineHeight: 20 },
  steps: { gap: 3, marginBottom: 6 },
  stepsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  stepText: { fontSize: 13, lineHeight: 18 },
  stepDetail: { opacity: 0.7 },
  showingFailed: { fontSize: 13, textAlign: 'center', paddingVertical: 8 },
  write: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: { flex: 1 },
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // With no button before it, the name keeps the screen's own margin.
  headerText: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingRight: 12,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerSub: { fontSize: 12 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  thread: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  mine: { alignItems: 'flex-end' },
  theirs: {
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: {
    fontSize: 16,
    lineHeight: 23,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingHorizontal: 4,
  },
  metaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  pillSpacer: { height: TOUCH_TARGET + 8 },
  // The first question while it is handed over: above the composer, then up to the thread's first row.
  handed: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: HANDED_GAP,
    alignItems: 'flex-end',
  },
  handedSent: { position: 'absolute', right: 4, bottom: -20, fontSize: 12 },
  hidden: { opacity: 0 },
  floating: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    maxWidth: '92%',
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  pillText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // A tool's name and subject can be long: it gives way so the timer stays whole.
  pillDoing: { flexShrink: 1 },
  pillTime: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  jump: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  approval: {
    marginHorizontal: 12,
    marginBottom: 10,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 6,
  },
  approvalEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrowText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  approvalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  approvalBody: {
    fontSize: 14,
    lineHeight: 19,
  },
  approvalButton: {
    marginTop: 8,
    height: TOUCH_TARGET,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approvalButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  composerDock: {
    paddingHorizontal: 12,
    paddingTop: 4,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
    paddingRight: 2,
    minHeight: 48,
  },
  input: {
    flex: 1,
    // Four lines, then the text scrolls inside the pill.
    maxHeight: 4 * 22 + 26,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: 16,
    lineHeight: 22,
  },
  sendTarget: {
    width: TOUCH_TARGET,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
