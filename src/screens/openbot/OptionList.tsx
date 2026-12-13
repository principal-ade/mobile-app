/**
 * A list the Bot sent for the person to pick from. Picking an option sends its
 * message as the person's own next message.
 *
 * The Bot sends it as a `showOptions` tool call; OpenBot's web app draws the
 * same call with its own renderer.
 */

import React, { useState } from 'react';
import { Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { LucideIcon } from '../../components/LucideIcon';

import { useTheme } from '@principal-ade/industry-theme';
import type { OpenBotToolCall } from './types';

export const OPTIONS_TOOL = 'showOptions';
const MAX_FACES = 5;
const FACE_OVERLAP = 9;
/** A list longer than this is paged and can be filtered; a shorter one is shown whole. */
const PAGED_FROM = 5;
const PAGE_SIZE = 3;
const ROW_HEIGHT = 52;

export interface BotOption {
  title: string;
  /** A small square picture before the name, such as a repo owner's avatar. */
  image?: string;
  detail?: string;
  badge?: string;
  /** People's pictures fanned at the end of the row, such as recent contributors. */
  faces?: string[];
  /** Sent as the person's message when they pick this. */
  message: string;
}

export interface BotOptionList {
  /** The tool call this came from. */
  id: string;
  title: string;
  caption?: string;
  options: BotOption[];
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

/** The option lists among a reply's tool calls. Anything malformed is left out. */
export function optionLists(calls: OpenBotToolCall[] | undefined): BotOptionList[] {
  const lists: BotOptionList[] = [];
  for (const call of calls ?? []) {
    if (call.name !== OPTIONS_TOOL) continue;
    let args: unknown = call.args;
    if (typeof args === 'string') {
      try {
        args = JSON.parse(args);
      } catch {
        continue;
      }
    }
    if (!args || typeof args !== 'object') continue;
    const { title, caption, options } = args as Record<string, unknown>;
    if (!Array.isArray(options)) continue;
    const shown: BotOption[] = [];
    for (const raw of options) {
      if (!raw || typeof raw !== 'object') continue;
      const option = raw as Record<string, unknown>;
      const name = text(option.title);
      const message = text(option.message);
      if (!name || !message) continue;
      const image = text(option.image);
      const faces = (Array.isArray(option.faces) ? option.faces : [])
        .filter((face): face is string => typeof face === 'string' && face.startsWith('https://'))
        .slice(0, MAX_FACES);
      shown.push({
        title: name,
        message,
        detail: text(option.detail),
        badge: text(option.badge),
        // The address is the Bot's: only https is fetched.
        ...(image?.startsWith('https://') ? { image } : {}),
        ...(faces.length > 0 ? { faces } : {}),
      });
    }
    if (shown.length === 0) continue;
    lists.push({
      id: call.id,
      title: text(title) ?? 'Options',
      caption: text(caption),
      options: shown,
    });
  }
  return lists;
}

export function OptionListCard({
  list,
  onPick,
  disabled,
}: {
  list: BotOptionList;
  onPick: (message: string) => void;
  /** While the Bot is working on a reply, nothing more can be sent. */
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  // A long list is shown a few rows at a time, with a box to narrow it, so it never fills the screen.
  const long = list.options.length > PAGED_FROM;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const wanted = query.trim().toLowerCase();
  const matching = wanted
    ? list.options.filter((option) =>
        `${option.title} ${option.detail ?? ''}`.toLowerCase().includes(wanted),
      )
    : list.options;
  const pages = long ? Math.max(1, Math.ceil(matching.length / PAGE_SIZE)) : 1;
  const at = Math.min(page, pages - 1);
  const shown = long ? matching.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE) : matching;
  return (
    <View style={[styles.card, { borderColor: theme.colors.border }]}>
      <View style={styles.head}>
        <View style={styles.headWords}>
          <Text style={[styles.title, { color: theme.colors.text }]}>{list.title}</Text>
          {list.caption ? (
            <Text style={[styles.caption, { color: theme.colors.textMuted }]}>{list.caption}</Text>
          ) : null}
        </View>
        {long ? (
          <TextInput
            style={[styles.filter, { borderColor: theme.colors.border, color: theme.colors.text }]}
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setPage(0);
            }}
            placeholder="Filter"
            placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel={`Filter ${list.title}`}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
        ) : null}
      </View>
      {long && shown.length === 0 ? (
        <View style={[styles.none, { borderTopColor: theme.colors.border }]}>
          <Text style={[styles.caption, { color: theme.colors.textMuted }]}>
            Nothing matches “{query.trim()}”.
          </Text>
        </View>
      ) : null}
      {shown.map((option, index) => (
        <TouchableOpacity
          key={`${index}-${option.title}`}
          style={[
            styles.row,
            {
              borderTopColor: theme.colors.border,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
          onPress={() => onPick(option.message)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={option.title}
          accessibilityHint={`Sends: ${option.message}`}
        >
          {option.image ? (
            <Image
              source={{ uri: option.image }}
              style={[styles.image, { backgroundColor: theme.colors.backgroundSecondary }]}
              accessibilityIgnoresInvertColors
            />
          ) : null}
          <View style={styles.words}>
            <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
              {option.title}
            </Text>
            {option.detail ? (
              <Text
                style={[styles.detail, { color: theme.colors.textSecondary }]}
                numberOfLines={2}
              >
                {option.detail}
              </Text>
            ) : null}
          </View>
          {option.badge ? (
            <View style={[styles.badge, { backgroundColor: theme.colors.backgroundSecondary }]}>
              <Text style={[styles.badgeText, { color: theme.colors.textSecondary }]}>
                {option.badge}
              </Text>
            </View>
          ) : null}
          {option.faces ? (
            <View style={styles.faces}>
              {option.faces.map((face, at) => (
                <Image
                  key={`${at}-${face}`}
                  source={{ uri: face }}
                  style={[
                    styles.face,
                    {
                      marginLeft: at === 0 ? 0 : -FACE_OVERLAP,
                      borderColor: theme.colors.background,
                      backgroundColor: theme.colors.backgroundSecondary,
                    },
                  ]}
                  accessibilityIgnoresInvertColors
                />
              ))}
            </View>
          ) : null}
        </TouchableOpacity>
      ))}
      {/* Rows that are not there still take their room, so the arrows stay under the thumb. */}
      {long && shown.length > 0 && shown.length < PAGE_SIZE ? (
        <View style={{ height: (PAGE_SIZE - shown.length) * ROW_HEIGHT }} />
      ) : null}
      {long && shown.length > 0 ? (
        <View style={[styles.pager, { borderTopColor: theme.colors.border }]}>
          <TouchableOpacity
            style={[styles.arrow, { opacity: at === 0 ? 0.35 : 1 }]}
            onPress={() => setPage(at - 1)}
            disabled={at === 0}
            accessibilityRole="button"
            accessibilityLabel="Earlier ones"
          >
            <LucideIcon name="ChevronLeft" size={20} color={theme.colors.textSecondary} />
          </TouchableOpacity>
          <Text style={[styles.count, { color: theme.colors.textMuted }]}>
            {at * PAGE_SIZE + 1}–{Math.min((at + 1) * PAGE_SIZE, matching.length)} of{' '}
            {matching.length}
          </Text>
          <TouchableOpacity
            style={[styles.arrow, { opacity: at >= pages - 1 ? 0.35 : 1 }]}
            onPress={() => setPage(at + 1)}
            disabled={at >= pages - 1}
            accessibilityRole="button"
            accessibilityLabel="More"
          >
            <LucideIcon name="ChevronRight" size={20} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headWords: { flex: 1, gap: 2 },
  filter: {
    width: 120,
    height: 36,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 15,
  },
  none: {
    minHeight: PAGE_SIZE * ROW_HEIGHT,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 13, fontVariant: ['tabular-nums'] },
  title: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: ROW_HEIGHT,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  image: { width: 32, height: 32, borderRadius: 8 },
  words: { flex: 1, gap: 1 },
  faces: { flexDirection: 'row', alignItems: 'center' },
  face: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 },
  name: { fontSize: 15, fontWeight: '600' },
  detail: { fontSize: 13, lineHeight: 18 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: '600' },
});
