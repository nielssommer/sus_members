'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, Input, Modal, Select, Space, Table, Tag } from 'antd';
import MemberLayout from '../_components/MemberLayout';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

export default function CancellationsPage() {
  const [data, setData] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [signature, setSignature] = useState<string | null>(null);
  const load = async (nextQ = q, nextStatus = status) => {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextStatus) params.set('status', nextStatus);
    const token = localStorage.getItem('accessToken');
    const res = await fetch(`${API_BASE}/cancellations?${params}`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setData(await res.json());
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const markDone = async (id: string) => {
    const token = localStorage.getItem('accessToken');
    const res = await fetch(`${API_BASE}/cancellations/${id}/done`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) await load();
  };
  return <MemberLayout>
    <Card title="Kündigungen">
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search placeholder="Volltextsuche: Name, E-Mail, Anschrift, Passnummer, Grund" value={q} onChange={(e) => setQ(e.target.value)} onSearch={(value) => load(value, status)} style={{ width: 420 }} />
        <Select allowClear placeholder="Status filtern" value={status} style={{ width: 180 }} onChange={(value) => { setStatus(value); load(q, value); }} options={[{ value: 'PENDING', label: 'Offen' }, { value: 'DONE', label: 'Erledigt' }]} />
      </Space>
      <Table rowKey="_id" dataSource={data} expandable={{ expandedRowRender: (r) => <div><p><b>Anschrift:</b> {r.address}</p><p><b>Passnummer:</b> {r.passNumber || '—'}</p><p><b>Grund:</b> {r.reason || '—'}</p><p><b>Bemerkungen:</b> {r.remarks || '—'}</p></div> }} columns={[
        { title: 'Name', render: (_: any, r: any) => `${r.firstName} ${r.lastName}` },
        { title: 'Geburtsdatum', dataIndex: 'birthDate', render: (v: string) => new Date(v).toLocaleDateString() },
        { title: 'E-Mail', dataIndex: 'email' },
        { title: 'Eingang', dataIndex: 'createdAt', render: (v: string) => new Date(v).toLocaleString() },
        { title: 'Status', render: (_: any, r: any) => r.status === 'DONE' ? <Tag color="success">Erledigt</Tag> : <Tag color="processing">Offen</Tag> },
        { title: 'Unterschrift', render: (_: any, r: any) => <Button size="small" onClick={() => setSignature(r.signature)}>Anzeigen</Button> },
        { title: 'Aktion', render: (_: any, r: any) => r.status !== 'DONE' && <Button type="primary" size="small" onClick={() => markDone(r._id)}>Erledigt</Button> },
      ]} />
    </Card>
    <Modal open={!!signature} footer={null} onCancel={() => setSignature(null)} title="Unterschrift"><img src={signature ?? ''} alt="Unterschrift" style={{ width: '100%' }} /></Modal>
  </MemberLayout>;
}
