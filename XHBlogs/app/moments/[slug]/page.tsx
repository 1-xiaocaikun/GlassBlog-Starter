import { notFound, redirect } from 'next/navigation';
import { momentIndex } from '../../../lib/contentIndex';

export function generateStaticParams() {
  return momentIndex().map(({ slug }) => ({ slug }));
}

export default async function MomentLink({ params }: { params: Promise<{slug: string}> }) {
  const { slug } = await params;
  const items = momentIndex();
  const entry = items.find(item => item.slug === slug)
    ?? items.find(item => encodeURIComponent(item.slug) === slug);
  if (!entry) notFound();
  redirect('/moments#' + encodeURIComponent(entry.slug));
}
