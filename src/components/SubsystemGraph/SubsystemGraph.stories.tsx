import type { Meta, StoryObj } from "@storybook/react-native-web-vite";
import React, { useState } from "react";
import { View } from "react-native";

import accessCollapsed from "./fixtures/access-collapsed.json";
import access from "./fixtures/access.json";
import pipeline from "./fixtures/pipeline.json";
import { SubsystemGraphView } from "./SubsystemGraphView";
import type { LaidOutSubsystemGraph } from "./types";

/**
 * The fixtures are real layouts: the web graph's own `buildSubsystemGraph` run
 * on its Storybook scenarios, so these stories can be compared against the web
 * stories of the same name.
 */
function Canvas({ graph }: { graph: LaidOutSubsystemGraph }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <View style={{ width: "100%", height: 700 }}>
      <SubsystemGraphView
        graph={graph}
        selectedId={selected}
        onSelect={setSelected}
      />
    </View>
  );
}

const meta: Meta = {
  title: "Subsystem/Graph",
  parameters: { layout: "fullscreen" },
};

export default meta;

type Story = StoryObj;

export const Pipeline: Story = {
  render: () => <Canvas graph={pipeline as LaidOutSubsystemGraph} />,
};

export const ContainersCollapsed: Story = {
  render: () => <Canvas graph={accessCollapsed as LaidOutSubsystemGraph} />,
};

export const ContainersOpen: Story = {
  render: () => <Canvas graph={access as LaidOutSubsystemGraph} />,
};
