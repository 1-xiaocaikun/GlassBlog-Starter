import { notFound } from 'next/navigation';
import { discussions } from '../../lib/discussions';
import Navbar from '../../components/Navbar';
import PageTransition from '../../components/PageTransition';
import Comments from '../../components/Comments';
import { siteConfig } from '../../siteConfig';
import { MessagesSquare } from 'lucide-react';

export const metadata = { title: '留言板 | '+siteConfig.title, description:'分享近况、想法和建议。' };

export default function Guestbook() {
  if (!discussions) notFound();
  return <div className="relative min-h-screen pb-20">
    <Navbar />
    <PageTransition>
      <main className="mx-auto mt-24 max-w-4xl px-4 sm:mt-32 sm:px-8">
        <div className="rounded-[2rem] border border-white/60 bg-white/70 p-5 text-slate-800 shadow-xl backdrop-blur-2xl sm:p-10 dark:border-white/10 dark:bg-slate-900/75 dark:text-white">
          <header className="mb-5 flex items-center gap-4 border-b border-slate-400/25 pb-6">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-indigo-500 to-violet-400 text-white shadow-lg"><MessagesSquare /></span>
            <div><h1 className="text-2xl font-bold tracking-wide sm:text-3xl">留言板</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">路过这里，留下你的近况或想法吧。留言公开可见，请勿填写私人信息。</p>
            </div>
          </header>
          <Comments />
        </div>
      </main>
    </PageTransition>
  </div>;
}
