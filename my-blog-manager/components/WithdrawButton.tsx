'use client';

import { useRef, useState } from 'react';
import { ArchiveRestore } from 'lucide-react';
import { useOperations } from '../context/OperationContext';
import { useToast } from './ToastProvider';

type Props = {
  kind: 'post' | 'chatter' | 'moment';
  slug: string;
  title: string;
  onWithdraw: (slug: string) => void;
};

export async function draftRequest(action: 'get' | 'withdraw' | 'save', body: object) {
  const config = await fetch('/backend_config.json', { cache: 'no-store' }).then(r => r.json());
  if (!config.api_port || config.previewOnly) throw Error('请先连接本机控制台');
  const response = await fetch(`http://127.0.0.1:${config.api_port}/api/drafts/${action}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw Error(data.message || '草稿操作未完成');
  return data;
}

export default function WithdrawButton({ kind, slug, title, onWithdraw }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const { operations } = useOperations();
  async function withdraw() {
    if (saving) return;
    if (operations.some(op => op.type === 'publish_article' && (op.value as {id?: string})?.id === slug)) {
      showToast('请先处理该帖的待发布操作', 'warning');
      return;
    }
    setSaving(true);
    try {
      const result = await draftRequest('withdraw', { type: kind, id: slug });
      dialog.current?.close();
      showToast(result.message, 'success');
      onWithdraw(slug);
    } catch (error) {
      dialog.current?.close();
      showToast(error instanceof Error ? error.message : '退回失败', 'error');
    } finally { setSaving(false); }
  }
  return <>
    <button type="button" aria-label="退回草稿" title="退回草稿"
      className="grid size-8 place-items-center rounded-xl bg-amber-100 text-amber-800 shadow-sm transition hover:bg-amber-200"
      onClick={e => { e.preventDefault(); e.stopPropagation(); dialog.current?.showModal(); }}>
      <ArchiveRestore size={16}/>
    </button>
    <dialog ref={dialog} aria-label="确认退回草稿"
      className="fixed inset-0 m-auto w-[min(92vw,25rem)] rounded-3xl border border-white/40 bg-white/95 p-6 text-left text-slate-800 shadow-xl backdrop:bg-slate-950/50 dark:bg-slate-900 dark:text-slate-100"
      onCancel={e => { if (saving) e.preventDefault(); }} onClick={e => e.stopPropagation()}>
      <h3 className="mb-3 text-lg font-bold">退回草稿？</h3>
      <p className="mb-3 line-clamp-2 break-words text-sm font-semibold">{title || '无标题'}</p>
      <p className="text-sm leading-6">草稿箱会保留原文，标为「修改帖」。同步两端并发布内容后，原链接和相关动态暂时下线。重新发布时恢复原地址。</p>
      <div className="mt-5 flex justify-end gap-3 text-sm">
        <button type="button" disabled={saving} className="rounded-xl px-4 py-2" onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" disabled={saving} className="rounded-xl bg-indigo-600 px-4 py-2 text-white" onClick={withdraw}>
          {saving ? '正在保存…' : '确认退回'}
        </button>
      </div>
    </dialog>
  </>;
}
