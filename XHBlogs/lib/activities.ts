import { contentIndex, momentIndex } from './contentIndex';

export type ActivityRecord = {
  id: string;
  type: '文章' | '杂谈' | '说说' | '照片';
  title: string;
  date: string;
  url: string;
  estimated?: boolean;
  event?: '首次发布' | '退回修改' | '重新发布';
};

const labels = new Map([['新增', '上传了图片'], ['修改', '修改了图片'], ['删除', '删除了图片']]);
const beijing = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function photoActivities(log: unknown): ActivityRecord[] {
  const photos: ActivityRecord[] = [];
  if (!Array.isArray(log)) return photos;
  for (const entry of log) {
    const title = labels.get(entry?.action);
    if (!title || typeof entry.date !== 'string') continue;
    const raw = entry.date.trim();
    const day = raw.slice(0, 10);
    const midnight = Date.parse(day + 'T00:00:00Z');
    if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== day) continue;
    // Older date-only records are placed at noon, independent of deployment time zone.
    const time = raw === day ? day + 'T12:00:00' : raw.replace(' ', 'T');
    const stamp = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(time) ? time : time + '+08:00');
    if (!Number.isFinite(stamp)) continue;
    photos.push({
      id: entry.id || 'photo-' + photos.length, type: '照片', title, url: '/photowall',
      date: beijing.format(stamp).replace(' ', 'T') + '+08:00',
      estimated: raw === day || entry.estimated === true,
    });
  }
  return photos;
}

function readActivities(folder: 'posts' | 'chatters' | 'moments', type: ActivityRecord['type'], route: string) {
  const entries = folder === 'moments' ? momentIndex() : contentIndex(folder);
  const result: ActivityRecord[] = [];
  for (const { slug, title, date, revisionHistory } of entries) {
    const base = { type, title: title || slug, url: '/' + route + '/' + encodeURIComponent(slug) };
    const key = folder + '-' + slug;
    const add = (raw: unknown, suffix: string, event?: ActivityRecord['event']) => {
      if (typeof raw !== 'string' || !raw) return;
      const local = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d)?$/.test(raw);
      const stamp = Date.parse(local ? raw.replace(' ', 'T') + '+08:00' : raw);
      if (!Number.isFinite(stamp)) return;
      result.push({ ...base, id: key + suffix, event,
        date: beijing.format(stamp).replace(' ', 'T') + '+08:00' });
    };
    add(date, '', revisionHistory.length ? '首次发布' : undefined);
    revisionHistory.forEach((item, index) => {
      add(item?.withdrawn, '-withdrawn-' + index, '退回修改');
      add(item?.republished, '-republished-' + index, '重新发布');
    });
  }
  return result;
}

export function getActivities(log: unknown) {
  return [
    ...readActivities('posts', '文章', 'posts'),
    ...readActivities('chatters', '杂谈', 'chatter'),
    ...readActivities('moments', '说说', 'moments'),
    ...photoActivities(log),
  ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
