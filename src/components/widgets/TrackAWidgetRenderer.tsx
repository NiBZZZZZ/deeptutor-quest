"use client";

import dynamic from "next/dynamic";
import {
  BinaryBeaconWidget,
  CubeNetWidget,
  RadarGridWidget,
  SwitchTrackWidget,
} from "@/components/widgets/BebrasWidgets";
import { BalanceScale } from "@/components/widgets/BalanceScale";
import {
  RuleCardsWidget,
  TruthIslandWidget,
  VennLogicWidget,
} from "@/components/widgets/CriticalThinkingWidgets";
import { FermiBuilderWidget } from "@/components/widgets/FermiBuilderWidget";
import { FractionRemainderSlots } from "@/components/widgets/FractionRemainderSlots";
import { LogicDeductionGrid } from "@/components/widgets/LogicDeductionGrid";
import { NumberLineBarModel } from "@/components/widgets/NumberLineBarModel";
import { RealWorldWidget } from "@/components/widgets/RealWorldWidget";
import { RobotGridWidget } from "@/components/widgets/RobotGridWidget";
import {
  LogicCircuitWidget,
  TrustArenaWidget,
  VariableLabWidget,
} from "@/components/widgets/SimulationWidgets";
import {
  ConstraintForgeWidget,
  OddsCompareWidget,
  PipelineFlowWidget,
  RookieBotWidget,
  TaskDagWidget,
} from "@/components/widgets/SystemsWidgets";
import type { WidgetPayload } from "@/lib/types";

const TenFrameWidget = dynamic(
  () => import("@/components/widgets/K12Widgets").then((m) => m.TenFrameWidget),
  { ssr: false },
);
const CoordinatePlotterWidget = dynamic(
  () =>
    import("@/components/widgets/K12Widgets").then(
      (m) => m.CoordinatePlotterWidget,
    ),
  { ssr: false },
);
const CodeTraceWidget = dynamic(
  () => import("@/components/widgets/K12Widgets").then((m) => m.CodeTraceWidget),
  { ssr: false },
);
const DataDistributionWidget = dynamic(
  () =>
    import("@/components/widgets/K12Widgets").then(
      (m) => m.DataDistributionWidget,
    ),
  { ssr: false },
);

export function TrackAWidgetRenderer({
  cardSeed,
  widget,
  selectedAnswer,
  onSelectAnswer,
  onSubmit,
  replayMode = false,
  disabled = false,
  revealState,
  showHints = false,
}: {
  cardSeed: string;
  widget: WidgetPayload;
  selectedAnswer: string;
  onSelectAnswer: (val: string) => void;
  onSubmit?: () => void;
  replayMode?: boolean;
  disabled?: boolean;
  revealState?: { picked: string; correct: string };
  showHints?: boolean;
}) {
  switch (widget.kind) {
    case "number_line_bar":
      return <NumberLineBarModel key={cardSeed} widget={widget} />;
    case "logic_grid":
      return (
        <LogicDeductionGrid
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
          disabled={disabled}
          revealState={revealState}
        />
      );
    case "fraction_remainder":
      return (
        <FractionRemainderSlots
          key={cardSeed}
          widget={widget}
          onChangeValue={onSelectAnswer}
          onSubmit={onSubmit}
        />
      );
    case "balance_scale":
      return <BalanceScale key={cardSeed} widget={widget} />;
    case "robot_grid":
      return (
        <RobotGridWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
          replayMode={replayMode}
        />
      );
    case "real_world_card":
      return (
        <RealWorldWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "rule_cards":
      return (
        <RuleCardsWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "truth_island":
      return (
        <TruthIslandWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "venn_logic":
      return (
        <VennLogicWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "pipeline_flow":
      return (
        <PipelineFlowWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "odds_compare":
      return (
        <OddsCompareWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "constraint_forge":
      return (
        <ConstraintForgeWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
          disabled={disabled}
        />
      );
    case "task_dag":
      return (
        <TaskDagWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "rookie_bot":
      return (
        <RookieBotWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "fermi_builder":
      return (
        <FermiBuilderWidget
          key={cardSeed}
          widget={widget}
          onChangeValue={onSelectAnswer}
          showHints={showHints}
          disabled={disabled}
        />
      );
    case "cube_net":
      return (
        <CubeNetWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "binary_beacon":
      return (
        <BinaryBeaconWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
          disabled={disabled}
        />
      );
    case "switch_track":
      return (
        <SwitchTrackWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "radar_mines":
      return (
        <RadarGridWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "logic_circuit":
      return (
        <LogicCircuitWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
          revealState={revealState}
          disabled={disabled}
        />
      );
    case "trust_arena":
      return (
        <TrustArenaWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "variable_lab":
      return (
        <VariableLabWidget
          key={cardSeed}
          widget={widget}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      );
    case "ten_frame":
      return (
        <TenFrameWidget
          key={cardSeed}
          {...widget}
          onSelectChoice={onSelectAnswer}
        />
      );
    case "coordinate_plotter":
      return (
        <CoordinatePlotterWidget
          key={cardSeed}
          {...widget}
          onSelectChoice={onSelectAnswer}
        />
      );
    case "code_trace_debugger":
      return (
        <CodeTraceWidget
          key={cardSeed}
          {...widget}
          onSelectChoice={onSelectAnswer}
        />
      );
    case "data_distribution_lab":
      return (
        <DataDistributionWidget
          key={cardSeed}
          {...widget}
          onSelectChoice={onSelectAnswer}
        />
      );
    default:
      return null;
  }
}
