/**
 * A list the Bot sent for the person to pick from. Picking an option sends its
 * message as the person's own next message.
 *
 * The Bot sends it as a `showOptions` tool call; OpenBot's web app draws the
 * same call with its own renderer.
 */

import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useTheme } from '@principal-ade/industry-theme';
import type { OpenBotToolCall } from './types';

export const OPTIONS_TOOL = 'showOptions';
const MAX_FACES = 5;
const FACE_OVERLAP = 9;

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
    lists.push({ id: call.id, title: text(title) ?? 'Options', caption: text(caption), options: shown });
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
  return (
    <View style={[styles.card, { borderColor: theme.colors.border }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: theme.colors.text }]}>{list.title}</Text>
        {list.caption ? (
          <Text style={[styles.caption, { color: theme.colors.textMuted }]}>{list.caption}</Text>
        ) : null}
      </View>
      {list.options.map((option, index) => (
        <TouchableOpacity
          key={`${index}-${option.title}`}
          style={[
            styles.row,
            { borderTopColor: theme.colors.border, opacity: disabled ? 0.5 : 1 },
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
              <Text style={[styles.detail, { color: theme.colors.textSecondary }]} numberOfLines={2}>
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
  head: { paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  title: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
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
