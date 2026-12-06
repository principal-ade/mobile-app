/**
 * How a Bot drives a subsystem model on screen: it calls tools, and each call
 * moves the walkthrough. The tool names and arguments follow the agent-driven
 * walkthrough prototype in the subsystem-modeling repo, so the same Bot calls
 * can drive the web graph and this one.
 *
 * Nothing here knows how the calls arrive. Whatever carries the Bot's tool
 * calls to the app hands them to `handleToolCall`.
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** One stop of a guided walkthrough: a trail, or one step of it, with the Bot's words. */
export interface GuideStep {
  id: string;
  title: string;
  trailId: string;
  /** Leave out to frame the whole trail. */
  stepIndex?: number;
  body: string;
  /** A point the Bot wants to stress at this stop. */
  guidance?: string;
}

export type WalkthroughToolCall =
  /** Bring the model on screen. */
  | { tool: "open_subsystem_model"; args?: { modelId?: string } }
  /** Set the stops of a walkthrough, and the question it answers. */
  | {
      tool: "subsystem_model_guided_walkthrough";
      args: { question: string; steps: GuideStep[] };
    }
  /** Walk the named stops in order, pausing on each. */
  | {
      tool: "subsystem_model_walkthrough_steps";
      args: { pauseMs: number; stepIds: string[] };
    };

export interface WalkthroughState {
  /** The Bot has asked for the model to be shown. */
  open: boolean;
  question?: string;
  steps: GuideStep[];
  activeIndex: number;
  /** The Bot is moving through the stops itself. */
  following: boolean;
}

const CLOSED: WalkthroughState = {
  open: false,
  steps: [],
  activeIndex: 0,
  following: false,
};

export function useAgentWalkthrough() {
  const [state, setState] = useState<WalkthroughState>(CLOSED);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopWalking = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stopWalking, [stopWalking]);

  const handleToolCall = useCallback(
    (call: WalkthroughToolCall) => {
      switch (call.tool) {
        case "open_subsystem_model":
          setState((current) => ({ ...current, open: true }));
          return;
        case "subsystem_model_guided_walkthrough":
          stopWalking();
          setState({
            open: true,
            question: call.args.question,
            steps: call.args.steps,
            activeIndex: 0,
            following: false,
          });
          return;
        case "subsystem_model_walkthrough_steps": {
          stopWalking();
          const { stepIds, pauseMs } = call.args;
          const visit = (position: number) => {
            setState((current) => {
              const index = current.steps.findIndex(
                (step) => step.id === stepIds[position],
              );
              const last = position >= stepIds.length - 1;
              return {
                ...current,
                activeIndex: index >= 0 ? index : current.activeIndex,
                following: !last,
              };
            });
            if (position < stepIds.length - 1) {
              timer.current = setTimeout(() => visit(position + 1), pauseMs);
            }
          };
          if (stepIds.length > 0) visit(0);
          return;
        }
      }
    },
    [stopWalking],
  );

  /** The person picks a stop themselves, which ends the Bot's own walk. */
  const goTo = useCallback(
    (index: number) => {
      stopWalking();
      setState((current) => ({
        ...current,
        activeIndex: Math.max(0, Math.min(current.steps.length - 1, index)),
        following: false,
      }));
    },
    [stopWalking],
  );

  const reset = useCallback(() => {
    stopWalking();
    setState(CLOSED);
  }, [stopWalking]);

  return { state, handleToolCall, goTo, reset };
}

export const WALKTHROUGH_TOOLS = [
  "open_subsystem_model",
  "subsystem_model_guided_walkthrough",
  "subsystem_model_walkthrough_steps",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseGuideStep(value: unknown): GuideStep | null {
  if (!isRecord(value)) return null;
  const { id, title, trailId, stepIndex, body, guidance } = value;
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof trailId !== "string"
  ) {
    return null;
  }
  return {
    id,
    title,
    trailId,
    body: typeof body === "string" ? body : "",
    ...(typeof stepIndex === "number" &&
    Number.isInteger(stepIndex) &&
    stepIndex >= 0
      ? { stepIndex }
      : {}),
    ...(typeof guidance === "string" && guidance ? { guidance } : {}),
  };
}

/**
 * Reads a tool call as it arrives from a Bot: a name, and arguments that are
 * either an object or JSON text. Returns null for any other tool, and for
 * arguments that do not fit, so a malformed call is ignored rather than drawn.
 */
export function parseWalkthroughToolCall(
  name: string,
  args: unknown,
): WalkthroughToolCall | null {
  let input = args;
  if (typeof input === "string") {
    try {
      input = input.trim() ? JSON.parse(input) : {};
    } catch {
      return null;
    }
  }
  const fields = isRecord(input) ? input : {};
  switch (name) {
    case "open_subsystem_model":
      return {
        tool: name,
        args:
          typeof fields.modelId === "string" ? { modelId: fields.modelId } : {},
      };
    case "subsystem_model_guided_walkthrough": {
      if (!Array.isArray(fields.steps)) return null;
      const steps = fields.steps
        .map(parseGuideStep)
        .filter((step) => step !== null);
      if (steps.length === 0) return null;
      return {
        tool: name,
        args: {
          question: typeof fields.question === "string" ? fields.question : "",
          steps,
        },
      };
    }
    case "subsystem_model_walkthrough_steps": {
      if (!Array.isArray(fields.stepIds)) return null;
      const stepIds = fields.stepIds.filter((id) => typeof id === "string");
      if (stepIds.length === 0) return null;
      const pauseMs =
        typeof fields.pauseMs === "number" && Number.isFinite(fields.pauseMs)
          ? Math.min(10_000, Math.max(0, fields.pauseMs))
          : 1800;
      return { tool: name, args: { pauseMs, stepIds } };
    }
    default:
      return null;
  }
}
