'use client';
import { useRef, useState } from 'react';
import { Upload, FileText } from 'lucide-react';
import { parseDiaryImport } from '@/lib/import';
import type { DiaryImport } from '@/lib/import';

export default function DiaryImporter({ onImport }: { onImport: (data: DiaryImport) => string }) {
  const [draft, setDraft] = useState<DiaryImport | null>(null);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function read(file?: File) {
    setDraft(null); setMessage(''); setFailed(false);
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('文件超过 5 MB，请按月拆分');
      setDraft(parseDiaryImport(await file.text()));
    } catch (e) { setMessage((e as Error).message); setFailed(true); }
  }
  const days = draft ? Object.keys(draft.days).sort() : [];
  return <section className="card import-card">
    <div className="section-title"><h2><Upload size={19}/>导入日记</h2><span className="soft-label">仅保存到当前浏览器</span></div>
    <p className="muted">选择整理好的 Techo 日记 JSON。保留全文和原文照片，并合并到对应日期；同一份文件重复导入不会增加重复记录。</p>
    <label className="import-file">选择日记导入文件<input ref={input} type="file" accept=".json,application/json" onChange={e => read(e.target.files?.[0])}/></label>
    {draft && <div className="import-preview"><strong><FileText size={17}/> {draft.source.name}</strong><p>{days[0]} 至 {days[days.length - 1]} · {days.length} 天</p><p className="hint">保留已有的非空心情和天气。导入前会保存一份本地恢复副本，日记内容不会上传到服务器。</p><button className="primary" onClick={() => {
      try { setMessage(onImport(draft)); setFailed(false); setDraft(null); if (input.current) input.current.value = ''; }
      catch (e) { setMessage((e as Error).message); setFailed(true); }
    }}>导入并保存 {days.length} 天日记</button></div>}
    {message && <p className={failed ? 'form-error' : 'import-success'} role={failed ? 'alert' : 'status'}>{message}</p>}
  </section>;
}
