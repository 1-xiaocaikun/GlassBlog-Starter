import { contentIndex, newestFirst } from '../../lib/contentIndex';
import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import { siteConfig } from '../../siteConfig';
import TimelineClient from '../../components/TimelineClient';
// 🌟 1. 引入 ToastProvider 喵！
import { ToastProvider } from '../../components/ToastProvider';

export const metadata = {
  title: "归档与探索 | " + siteConfig.title,
};

export default function Timeline() {
  const tagCounts: Record<string, number> = Object.create(null);
  const posts = contentIndex('posts').sort(newestFirst).map(post => {
    const tags = post.tags.length ? post.tags : ['未分类'];
    for (const tag of tags) tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    return {
      slug: post.slug, title: post.title || '无标题', date: post.date || '1970-01-01',
      description: post.description, tags, cover: post.cover || siteConfig.defaultPostCover,
    };
  });

  const tagsArray = Object.keys(tagCounts)
    .map(name => ({ name, count: tagCounts[name] }))
    .sort((a, b) => b.count - a.count);

  return (
    // 🌟 2. 在最外层用 ToastProvider 包裹整个页面
    <ToastProvider>
      <div className="min-h-screen relative pb-32">
        <Navbar />
        <PageTransition>
          <TimelineClient posts={posts} tags={tagsArray} />
        </PageTransition>
      </div>
    </ToastProvider>
  );
}