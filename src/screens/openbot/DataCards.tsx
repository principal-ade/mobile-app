/**
 * Figures and tables the Bot sent to be read at a glance: a few headline
 * figures, or rows to compare.
 *
 * The Bot sends them as `showMetrics` and `showTable` tool calls; OpenBot's
 * web app draws the same calls with its own renderers. What a card holds is
 * the Bot's, so anything malformed is left out and only https links open.
 */

import React, { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { LucideIcon } from '../../components/LucideIcon';

import { useTheme } from '@principal-ade/industry-theme';
import type { OpenBotToolCall } from './types';

export const METRICS_TOOL = 'showMetrics';
export const TABLE_TOOL = 'showTable';
const MAX_METRICS = 6;
const MAX_COLUMNS = 8;
const MAX_ROWS = 100;
/** A table longer than this is shown a page at a time, so it never fills the screen. */
const PAGE_SIZE = 8;
const ROW_HEIGHT = 40;
const MIN_COLUMN = 72;
const MAX_COLUMN = 200;

export type Tone = 'neutral' | 'positive' | 'caution' | 'negative';

export interface BotMetric {
  label: string;
  /** Already formatted by the Bot, with any unit or currency. */
  value: string;
  /** The movement, such as "+12% on last month". */
  change?: string;
  changeTone: Tone;
  /** The page the figure came from. */
  link?: string;
}

export interface BotMetrics {
  /** The tool call this came from. */
  id: string;
  title: string;
  caption?: string;
  metrics: BotMetric[];
}

export type Cell = string | number;

export interface BotTable {
  /** The tool call this came from. */
  id: string;
  title: string;
  caption?: string;
  columns: string[];
  /** One cell for each column. */
  rows: Cell[][];
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const TONES: Tone[] = ['neutral', 'positive', 'caution', 'negative'];

/** A call's arguments as an object. The server stores them as an object or as JSON text. */
function argsOf(call: OpenBotToolCall): Record<string, unknown> | undefined {
  let args: unknown = call.args;
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args);
    } catch {
      return undefined;
    }
  }
  return args && typeof args === 'object' && !Array.isArray(args)
    ? (args as Record<string, unknown>)
    : undefined;
}

/** The headline figures among a reply's tool calls. */
export function metricCards(calls: OpenBotToolCall[] | undefined): BotMetrics[] {
  const cards: BotMetrics[] = [];
  for (const call of calls ?? []) {
    if (call.name !== METRICS_TOOL) continue;
    const args = argsOf(call);
    if (!args || !Array.isArray(args.metrics)) continue;
    const metrics: BotMetric[] = [];
    for (const raw of args.metrics) {
      if (!raw || typeof raw !== 'object') continue;
      const metric = raw as Record<string, unknown>;
      const label = text(metric.label);
      // A figure sent as a number is still a figure.
      const value =
        typeof metric.value === 'number' ? metric.value.toLocaleString() : text(metric.value);
      if (!label || !value) continue;
      const link = text(metric.link);
      metrics.push({
        label,
        value,
        change: text(metric.change),
        changeTone: TONES.includes(metric.changeTone as Tone)
          ? (metric.changeTone as Tone)
          : 'neutral',
        ...(link?.startsWith('https://') ? { link } : {}),
      });
      if (metrics.length === MAX_METRICS) break;
    }
    if (metrics.length === 0) continue;
    cards.push({
      id: call.id,
      title: text(args.title) ?? 'Figures',
      caption: text(args.caption),
      metrics,
    });
  }
  return cards;
}

/** The tables among a reply's tool calls. A row without one cell for each column is left out. */
export function tableCards(calls: OpenBotToolCall[] | undefined): BotTable[] {
  const cards: BotTable[] = [];
  for (const call of calls ?? []) {
    if (call.name !== TABLE_TOOL) continue;
    const args = argsOf(call);
    if (!args || !Array.isArray(args.columns) || !Array.isArray(args.rows)) continue;
    const columns = args.columns.map(text);
    if (columns.length === 0 || columns.length > MAX_COLUMNS || columns.some((name) => !name))
      continue;
    const rows: Cell[][] = [];
    for (const raw of args.rows) {
      const cells = (raw as { cells?: unknown } | null)?.cells;
      if (!Array.isArray(cells) || cells.length !== columns.length) continue;
      if (!cells.every((cell) => typeof cell === 'string' || Number.isFinite(cell))) continue;
      rows.push(cells as Cell[]);
      if (rows.length === MAX_ROWS) break;
    }
    if (rows.length === 0) continue;
    cards.push({
      id: call.id,
      title: text(args.title) ?? 'Table',
      caption: text(args.caption),
      columns: columns as string[],
      rows,
    });
  }
  return cards;
}

function CardHead({ title, caption }: { title: string; caption?: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.head}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      {caption ? (
        <Text style={[styles.caption, { color: theme.colors.textMuted }]}>{caption}</Text>
      ) : null}
    </View>
  );
}

export function MetricsCard({ card }: { card: BotMetrics }) {
  const { theme } = useTheme();
  const toneColor: Record<Tone, string> = {
    neutral: theme.colors.textSecondary,
    positive: theme.colors.success,
    caution: theme.colors.warning,
    negative: theme.colors.error,
  };
  return (
    <View style={[styles.card, { borderColor: theme.colors.border }]}>
      <CardHead title={card.title} caption={card.caption} />
      <View style={[styles.tiles, { borderTopColor: theme.colors.border }]}>
        {card.metrics.map((metric, index) => {
          const link = metric.link;
          const words = (
            <>
              <View style={styles.labelLine}>
                <Text
                  style={[styles.label, { color: theme.colors.textMuted }]}
                  numberOfLines={1}
                >
                  {metric.label}
                </Text>
                {link ? (
                  <LucideIcon name="ArrowUpRight" size={12} color={theme.colors.textMuted} />
                ) : null}
              </View>
              <Text
                style={[styles.value, { color: theme.colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {metric.value}
              </Text>
              {metric.change ? (
                <Text
                  style={[styles.change, { color: toneColor[metric.changeTone] }]}
                  numberOfLines={2}
                >
                  {metric.change}
                </Text>
              ) : null}
            </>
          );
          // Two across. An odd one out at the end takes the whole row.
          const alone = card.metrics.length % 2 === 1 && index === card.metrics.length - 1;
          const tile = [
            styles.tile,
            alone ? styles.tileAlone : null,
            { backgroundColor: theme.colors.backgroundSecondary },
          ];
          return link ? (
            <TouchableOpacity
              key={`${index}-${metric.label}`}
              style={tile}
              onPress={() => {
                Linking.openURL(link).catch(() => {});
              }}
              accessibilityRole="link"
              accessibilityLabel={`${metric.label}: ${metric.value}`}
              accessibilityHint="Opens where this figure came from"
            >
              {words}
            </TouchableOpacity>
          ) : (
            <View
              key={`${index}-${metric.label}`}
              style={tile}
              accessible
              accessibilityLabel={`${metric.label}: ${metric.value}${metric.change ? `, ${metric.change}` : ''}`}
            >
              {words}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const shownCell = (cell: Cell) => (typeof cell === 'number' ? cell.toLocaleString() : cell);

/** Numbers by size, words by the alphabet; where a column mixes them, numbers come first. */
function compare(left: Cell, right: Cell): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  if (typeof left === 'number') return -1;
  if (typeof right === 'number') return 1;
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' });
}

export function TableCard({ card }: { card: BotTable }) {
  const { theme } = useTheme();
  const [sort, setSort] = useState<{ column: number; down: boolean } | null>(null);
  const [page, setPage] = useState(0);

  // A column of figures is set against its right edge, so they line up to be compared.
  const numeric = useMemo(
    () => card.columns.map((_, at) => card.rows.every((row) => typeof row[at] === 'number')),
    [card],
  );
  // Wide enough for its longest cell, within limits; the table scrolls sideways past the screen.
  const widths = useMemo(
    () =>
      card.columns.map((name, at) => {
        const longest = card.rows.reduce(
          (most, row) => Math.max(most, shownCell(row[at]).length),
          name.length + 2,
        );
        return Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, longest * 7.5 + 24));
      }),
    [card],
  );
  const rows = useMemo(() => {
    if (!sort) return card.rows;
    const ordered = [...card.rows].sort((a, b) => compare(a[sort.column], b[sort.column]));
    return sort.down ? ordered.reverse() : ordered;
  }, [card, sort]);

  const long = rows.length > PAGE_SIZE;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const at = Math.min(page, pages - 1);
  const shown = long ? rows.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE) : rows;

  return (
    <View style={[styles.card, { borderColor: theme.colors.border }]}>
      <CardHead title={card.title} caption={card.caption} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false}>
        <View>
          <View
            style={[
              styles.tableRow,
              {
                borderTopColor: theme.colors.border,
                backgroundColor: theme.colors.backgroundSecondary,
              },
            ]}
          >
            {card.columns.map((name, column) => {
              const sorted = sort?.column === column ? sort : null;
              return (
                <TouchableOpacity
                  key={name}
                  style={[
                    styles.cell,
                    styles.headCell,
                    { width: widths[column] },
                    numeric[column] ? styles.headEnd : null,
                  ]}
                  onPress={() => {
                    // Up, then down, then as the Bot sent it.
                    setSort(sorted ? (sorted.down ? null : { column, down: true }) : { column, down: false });
                    setPage(0);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Sort by ${name}`}
                  accessibilityState={{ selected: Boolean(sorted) }}
                >
                  <Text
                    style={[styles.columnName, { color: theme.colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {name}
                  </Text>
                  {sorted ? (
                    <LucideIcon
                      name={sorted.down ? 'ChevronDown' : 'ChevronUp'}
                      size={13}
                      color={theme.colors.textSecondary}
                    />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
          {shown.map((row, index) => (
            <View
              key={`${at}-${index}`}
              style={[styles.tableRow, { borderTopColor: theme.colors.border }]}
            >
              {row.map((cell, column) => (
                <View
                  key={column}
                  style={[
                    styles.cell,
                    { width: widths[column] },
                    numeric[column] ? styles.cellEnd : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.cellText,
                      { color: column === 0 ? theme.colors.text : theme.colors.textSecondary },
                      typeof cell === 'number' ? styles.figure : null,
                    ]}
                    numberOfLines={2}
                  >
                    {shownCell(cell)}
                  </Text>
                </View>
              ))}
            </View>
          ))}
          {/* Rows that are not there still take their room, so the arrows stay under the thumb. */}
          {long && shown.length < PAGE_SIZE ? (
            <View style={{ height: (PAGE_SIZE - shown.length) * ROW_HEIGHT }} />
          ) : null}
        </View>
      </ScrollView>
      {long ? (
        <View style={[styles.pager, { borderTopColor: theme.colors.border }]}>
          <TouchableOpacity
            style={[styles.arrow, { opacity: at === 0 ? 0.35 : 1 }]}
            onPress={() => setPage(at - 1)}
            disabled={at === 0}
            accessibilityRole="button"
            accessibilityLabel="Earlier rows"
          >
            <LucideIcon name="ChevronLeft" size={20} color={theme.colors.textSecondary} />
          </TouchableOpacity>
          <Text style={[styles.count, { color: theme.colors.textMuted }]}>
            {at * PAGE_SIZE + 1}–{Math.min((at + 1) * PAGE_SIZE, rows.length)} of {rows.length}
          </Text>
          <TouchableOpacity
            style={[styles.arrow, { opacity: at >= pages - 1 ? 0.35 : 1 }]}
            onPress={() => setPage(at + 1)}
            disabled={at >= pages - 1}
            accessibilityRole="button"
            accessibilityLabel="More rows"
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
  head: { gap: 2, paddingHorizontal: 12, paddingVertical: 10 },
  title: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18 },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 72,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  tileAlone: { flexBasis: '100%' },
  labelLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { flexShrink: 1, fontSize: 12, fontWeight: '500' },
  value: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  change: { fontSize: 12, lineHeight: 16 },
  tableRow: {
    flexDirection: 'row',
    minHeight: ROW_HEIGHT,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cell: { justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  headCell: { flexDirection: 'row', alignItems: 'center', gap: 2, justifyContent: 'flex-start' },
  // A heading runs across and a cell runs down, so the right edge is a different axis in each.
  headEnd: { justifyContent: 'flex-end' },
  cellEnd: { alignItems: 'flex-end' },
  columnName: { flexShrink: 1, fontSize: 12, fontWeight: '600' },
  cellText: { fontSize: 14, lineHeight: 18 },
  figure: { fontVariant: ['tabular-nums'] },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 13, fontVariant: ['tabular-nums'] },
});
