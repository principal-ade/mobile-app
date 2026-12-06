/**
 * What a Bot put on screen in a reply, read from the reply's tool calls: a
 * subsystem model, and the stops of a walkthrough through it.
 *
 * A model stays in play across replies. A Bot can open it once and walk a
 * different path through it later without sending it again.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { parseWalkthroughToolCall } from "../../components/SubsystemGraph/agentWalkthrough";
import type {
  GuideStep,
  SubsystemModelPayload,
} from "../../components/SubsystemGraph/agentWalkthrough";
import { layoutSubsystemModel, type SubsystemModelInput } from "../../components/SubsystemGraph/layoutModel";
import type { LaidOutSubsystemGraph } from "../../components/SubsystemGraph/types";
import type { OpenBotMessage } from "./types";

export interface BotShowing {
  /** The reply this belongs to. */
  messageId: string;
  title: string;
  model: SubsystemModelPayload;
  /** The question the walkthrough answers, when the Bot gave one. */
  question?: string;
  steps: GuideStep[];
  /** Stops the Bot asked to be walked through, in order, pausing on each. */
  walk?: { stepIds: string[]; pauseMs: number };
}

const DEFAULT_TITLE = "Model";

/** Each reply that shows something, by message id. */
export function botShowings(
  messages: OpenBotMessage[],
): Map<string, BotShowing> {
  const showings = new Map<string, BotShowing>();
  let title = DEFAULT_TITLE;
  let model: SubsystemModelPayload | undefined;
  let steps: GuideStep[] = [];
  for (const message of messages) {
    if (message.role !== "assistant" || !message.toolCalls) continue;
    let touched = false;
    let question: string | undefined;
    let walk: BotShowing["walk"];
    for (const raw of message.toolCalls) {
      const call = parseWalkthroughToolCall(raw.name, raw.args);
      if (!call) continue;
      touched = true;
      if (call.tool === "open_subsystem_model") {
        if (call.args?.model) {
          model = call.args.model;
          title = call.args.title ?? DEFAULT_TITLE;
          steps = [];
        }
      } else if (call.tool === "subsystem_model_guided_walkthrough") {
        question = call.args.question || undefined;
        steps = call.args.steps;
      } else {
        walk = call.args;
      }
    }
    if (!touched || !model) continue;
    // Only stops on a trail this model has can be shown.
    const trailIds = new Set(model.trails.map((trail) => trail.id));
    const shown = steps.filter((step) => trailIds.has(step.trailId));
    showings.set(message.id, {
      messageId: message.id,
      title,
      model,
      question,
      steps: shown,
      ...(walk ? { walk } : {}),
    });
  }
  return showings;
}

export interface OpenShowing {
  showing: BotShowing;
  /** Null while the model is being laid out, or if it could not be. */
  graph: LaidOutSubsystemGraph | null;
  failed: boolean;
  activeIndex: number;
  /** The Bot's own walk is in progress. */
  following: boolean;
  collapsed: boolean;
}

/**
 * Which showing is on screen and where it is. A reply that arrives while the
 * person is watching opens its model and, if the Bot asked, walks it; older
 * replies open only when tapped.
 */
export function useBotShowing(
  messages: OpenBotMessage[],
  working: boolean,
  /** Start with the latest showing already open at this stop. */
  initialStop?: number,
  /** Which way the model runs: down a tall screen, across a wide one. */
  direction: "horizontal" | "vertical" = "vertical",
) {
  const showings = useMemo(() => botShowings(messages), [messages]);
  const [openId, setOpenId] = useState<string | null>(() =>
    initialStop === undefined ? null : ([...showings.keys()].pop() ?? null),
  );
  const [activeIndex, setActiveIndex] = useState(initialStop ?? 0);
  const [following, setFollowing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const showing = openId ? showings.get(openId) : undefined;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopWalking = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setFollowing(false);
  }, []);
  useEffect(
    () => () => void (timer.current && clearTimeout(timer.current)),
    [],
  );

  const open = useCallback(
    (target: BotShowing, at?: number) => {
      stopWalking();
      setOpenId(target.messageId);
      setCollapsed(false);
      const last = Math.max(0, target.steps.length - 1);
      if (at !== undefined || !target.walk) {
        setActiveIndex(Math.min(last, Math.max(0, at ?? 0)));
        return;
      }
      const stops = target.walk.stepIds
        .map((id) => target.steps.findIndex((step) => step.id === id))
        .filter((index) => index >= 0);
      if (stops.length === 0) {
        setActiveIndex(0);
        return;
      }
      const { pauseMs } = target.walk;
      const visit = (position: number) => {
        setActiveIndex(stops[position]);
        const more = position < stops.length - 1;
        setFollowing(more);
        if (more)
          timer.current = setTimeout(() => visit(position + 1), pauseMs);
      };
      visit(0);
    },
    [stopWalking],
  );

  // A reply that has just landed opens what it shows.
  const wasWorking = useRef(false);
  const last = messages[messages.length - 1];
  const landed = last?.role === "assistant" ? showings.get(last.id) : undefined;
  useEffect(() => {
    const justReplied = wasWorking.current && !working;
    wasWorking.current = working;
    if (justReplied && landed) open(landed);
  }, [working, landed, open]);

  // Layout is quick but not instant, and the same model comes back as a new
  // object on every history read, so it is keyed by its content.
  const modelKey = useMemo(
    () => (showing ? direction + JSON.stringify(showing.model) : null),
    [showing, direction],
  );
  const [laidOut, setLaidOut] = useState<{
    key: string;
    graph: LaidOutSubsystemGraph | null;
  } | null>(null);
  useEffect(() => {
    if (!modelKey || !showing) return;
    let current = true;
    layoutSubsystemModel(
      showing.title,
      // The layout's own type asks for where each step lives in code. A Bot's
      // model need not say, and the layout does not read it.
      showing.model as unknown as SubsystemModelInput,
      { direction },
    ).then(
      (graph) => current && setLaidOut({ key: modelKey, graph }),
      () => current && setLaidOut({ key: modelKey, graph: null }),
    );
    return () => {
      current = false;
    };
    // `showing` changes identity with every history read; the key is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey]);
  const ready = laidOut && laidOut.key === modelKey ? laidOut : null;

  const goTo = useCallback(
    (index: number) => {
      stopWalking();
      setActiveIndex(index);
    },
    [stopWalking],
  );
  const setFolded = useCallback(
    (next: boolean) => {
      if (next) stopWalking();
      setCollapsed(next);
    },
    [stopWalking],
  );

  const current: OpenShowing | null = showing
    ? {
        showing,
        graph: ready?.graph ?? null,
        failed: ready !== null && ready.graph === null,
        activeIndex: Math.min(
          activeIndex,
          Math.max(0, showing.steps.length - 1),
        ),
        following,
        collapsed,
      }
    : null;

  return { showings, current, open, goTo, setFolded };
}
