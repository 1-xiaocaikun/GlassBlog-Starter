import { siteConfig } from '../siteConfig';
const c = siteConfig.giscusConfig;
export const discussions = !!(c.repo && c.repoId && c.category && c.categoryId);
