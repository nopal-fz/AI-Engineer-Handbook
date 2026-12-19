import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'AI Engineer Handbook';
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ai-engineer-handbook-eight.vercel.app';
export const portfolioUrl = 'https://nopals-fz-portfolio.vercel.app';

export const gitConfig = {
  user: 'nopal-fz',
  repo: 'AI-Engineer-Handbook',
  branch: 'main',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
