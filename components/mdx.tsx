import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import type { MDXComponents } from 'mdx/types';
import { Intuisi, Jebakan, Versi } from '@/components/learn/blocks';
import { Quiz } from '@/components/learn/quiz';
import { PipelineMap } from '@/components/diagram/pipeline-map';
import { ChunkingPlayground } from '@/components/sim/chunking-playground';
import { ChunkingSteps } from '@/components/diagram/chunking-steps';
import { RagFlowSteps } from '@/components/diagram/rag-flow-steps';
import { ParseCompare } from '@/components/sim/parse-compare';
import { CleaningPlayground } from '@/components/sim/cleaning-playground';
import { EmbeddingSpace } from '@/components/sim/embedding-space';
import { SimilarityCalc } from '@/components/sim/similarity-calc';
import { HnswVisualizer } from '@/components/sim/hnsw-visualizer';
import { RetrievalArena } from '@/components/sim/retrieval-arena';
import { QueryTransformLab } from '@/components/sim/query-transform-lab';
import { MmrDemo, RerankLab } from '@/components/sim/rerank-lab';
import { PromptBuilder } from '@/components/sim/prompt-builder';
import { ArchitectureFlow } from '@/components/diagram/architecture-flow';
import { MetricCalculator } from '@/components/sim/metric-calculator';
import { GateLab } from '@/components/sim/gate-lab';
import { CostCalculator } from '@/components/sim/cost-calculator';
import { InterviewBank } from '@/components/learn/interview-bank';
import { AgentRunCompare, AgentTrace } from '@/components/sim/agent-trace';
import { ToolCallLab } from '@/components/sim/tool-call-lab';
import { MemoryCalculator } from '@/components/sim/memory-calculator';
import { AgentLoopSteps } from '@/components/diagram/agent-loop-steps';
import { LlmopsLoopSteps } from '@/components/diagram/llmops-loop-steps';
import { SampleSizeLab } from '@/components/sim/sample-size-lab';
import { JudgeCalibration } from '@/components/sim/judge-calibration';
import { ExperimentDiff } from '@/components/sim/experiment-diff';
import { TraceDashboard } from '@/components/sim/trace-dashboard';
import { PromptDiff } from '@/components/sim/prompt-diff';
import { DriftSim } from '@/components/sim/drift-sim';
import { CacheLab } from '@/components/sim/cache-lab';
import { GpuMemoryCalc } from '@/components/sim/gpu-memory-calc';
import { LossCurves } from '@/components/sim/loss-curves';
import { FinetuneCompare } from '@/components/sim/finetune-compare';
import { EmbedCompare } from '@/components/sim/embed-compare';
import { DpoCalc } from '@/components/sim/dpo-calc';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Accordion,
    Accordions,
    Step,
    Steps,
    Tab,
    Tabs,
    Intuisi,
    Jebakan,
    Versi,
    Quiz,
    PipelineMap,
    ChunkingPlayground,
    ChunkingSteps,
    RagFlowSteps,
    ParseCompare,
    CleaningPlayground,
    EmbeddingSpace,
    SimilarityCalc,
    HnswVisualizer,
    RetrievalArena,
    QueryTransformLab,
    RerankLab,
    MmrDemo,
    PromptBuilder,
    ArchitectureFlow,
    MetricCalculator,
    GateLab,
    CostCalculator,
    InterviewBank,
    AgentTrace,
    AgentRunCompare,
    ToolCallLab,
    MemoryCalculator,
    AgentLoopSteps,
    LlmopsLoopSteps,
    SampleSizeLab,
    JudgeCalibration,
    ExperimentDiff,
    TraceDashboard,
    PromptDiff,
    DriftSim,
    CacheLab,
    GpuMemoryCalc,
    LossCurves,
    FinetuneCompare,
    EmbedCompare,
    DpoCalc,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
