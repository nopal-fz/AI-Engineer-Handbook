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
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
