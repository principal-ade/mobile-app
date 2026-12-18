/**
 * A Bot's reply as markdown, tuned for a chat thread: body text at reading
 * size, real monospace for code, and code blocks that scroll sideways inside
 * a rounded frame instead of wrapping.
 */

import React, { useMemo } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextStyle } from 'react-native';
import { useTheme } from '@principal-ade/industry-theme';
import { Renderer, useMarkdown } from 'react-native-marked';
import type { MarkedStyles } from 'react-native-marked';

// The web default names Menlo first so Storybook and the store screenshots match iOS.
const MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'Menlo, monospace',
});

export function BotMarkdown({ children }: { children: string }) {
  const { theme } = useTheme();

  const renderer = useMemo(() => {
    const frame = {
      backgroundColor: theme.colors.backgroundLight,
      borderColor: theme.colors.border,
    };
    const codeText = { color: theme.colors.text };

    class ChatRenderer extends Renderer {
      private count = 0;

      code(text: string) {
        return (
          <View key={`code-${this.count++}`} style={[styles.codeFrame, frame]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Text style={[styles.codeText, codeText]}>{text}</Text>
            </ScrollView>
          </View>
        );
      }

      /**
       * The Text around a paragraph's words, with a sliver of spare height under them.
       *
       * On iOS a Text with no line limit is drawn into its frame with clipping as the frame's line
       * break mode (RCTTextLayoutManager). The frame's height is the measured height rounded to
       * the pixel grid along with everything above it, and now and then it comes out a third of a
       * point short. The last line then does not fit, and the line before it is drawn clipped
       * instead of wrapped: its end runs off the edge and a blank line is left under it. The spare
       * line is one point tall and empty, so when the frame is short it is the one that goes.
       */
      text(children: string | React.ReactNode[], style?: TextStyle) {
        if (typeof children === 'string') {
          return (
            <Text selectable key={this.getKey()} style={style}>
              {children}
            </Text>
          );
        }
        return (
          <Text selectable key={this.getKey()} style={style}>
            {children}
            {Platform.OS === 'ios' ? <Text style={styles.spare}>{'\n '}</Text> : null}
          </Text>
        );
      }

      link(children: string | React.ReactNode[], href: string, linkStyle?: TextStyle) {
        return (
          <Text
            key={`link-${this.count++}`}
            style={linkStyle}
            onPress={() => {
              Linking.openURL(href).catch(() => {});
            }}
          >
            {children}
          </Text>
        );
      }
    }
    return new ChatRenderer();
  }, [theme]);

  const markedStyles: MarkedStyles = useMemo(
    () => ({
      text: { fontSize: 16, lineHeight: 23, color: theme.colors.text },
      paragraph: { paddingVertical: 0, marginBottom: 10 },
      li: { fontSize: 16, lineHeight: 23, color: theme.colors.text },
      list: { marginBottom: 10 },
      strong: { fontWeight: '700', color: theme.colors.text },
      em: { fontStyle: 'italic', color: theme.colors.text },
      link: { color: theme.colors.accent, fontStyle: 'normal' },
      h1: { fontSize: 21, lineHeight: 28, fontWeight: '700', marginBottom: 8 },
      h2: { fontSize: 19, lineHeight: 26, fontWeight: '700', marginBottom: 8 },
      h3: { fontSize: 17, lineHeight: 24, fontWeight: '700', marginBottom: 6 },
      codespan: {
        fontFamily: MONO,
        fontStyle: 'normal',
        fontSize: 14,
        color: theme.colors.text,
        backgroundColor: theme.colors.backgroundSecondary,
      },
    }),
    [theme],
  );

  const nodes = useMarkdown(children, {
    renderer,
    styles: markedStyles,
    theme: {
      colors: {
        text: theme.colors.text,
        link: theme.colors.accent,
        code: theme.colors.text,
        border: theme.colors.border,
      },
    },
  });

  // The last block's bottom margin would double up with the row's own spacing.
  return <View style={styles.body}>{nodes}</View>;
}

const styles = StyleSheet.create({
  body: { marginBottom: -10 },
  codeFrame: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  spare: { fontSize: 1, lineHeight: 1 },
  codeText: {
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 19,
  },
});
