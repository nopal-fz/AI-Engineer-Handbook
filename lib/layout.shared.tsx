import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { appName, gitConfig, portfolioUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <span className="flex items-center gap-2 font-heading text-[15px] font-semibold tracking-tight">
          <span aria-hidden className="inline-block size-2.5 rounded-sm bg-fd-primary" />
          {appName}
        </span>
      ),
    },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
    links: [
      { text: 'Modul RAG', url: '/docs/rag', active: 'nested-url' },
      { text: 'Created by Naufal', url: portfolioUrl, external: true },
    ],
  };
}
