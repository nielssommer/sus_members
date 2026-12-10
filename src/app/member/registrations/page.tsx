'use client';

import React, { useEffect, useState } from 'react';
import { Card, Checkbox, Input, Select, Table, Tag } from 'antd';
import MemberLayout from '../_components/MemberLayout';
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

export default function RegistrationsList() {
  const [data, setData] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [status, setStatus] = useState<string | undefined>();
  const [applicationType, setApplicationType] = useState<string | undefined>();

  const load = async (filters?: { status?: string; applicationType?: string }) => {
    const at = localStorage.getItem('accessToken');
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    const selectedStatus = filters && 'status' in filters ? filters.status : status;
    const selectedApplicationType = filters && 'applicationType' in filters
      ? filters.applicationType
      : applicationType;
    if (selectedStatus) params.set('status', selectedStatus);
    if (selectedApplicationType) params.set('applicationType', selectedApplicationType);
    const res = await fetch(`${API_BASE}/admin/registrations?${params.toString()}`, {
      headers: { Authorization: `Bearer ${at}` },
    });
    setData(await res.json());
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const filteredData = showDone
    ? data
    : data.filter((r) => status === 'DONE' || String(r?.status).toUpperCase() !== 'DONE');

  return (
    <MemberLayout>
      <Card title="Registrierungen">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12, alignItems: 'center' }}>
          <Input.Search placeholder="Name/E-Mail" value={q} onChange={e=>setQ(e.target.value)} onSearch={() => load()} style={{ maxWidth: 360 }} />
          <Select
            allowClear
            placeholder="Status filtern"
            value={status}
            onChange={(value) => {
              setStatus(value);
              load({ status: value });
            }}
            style={{ minWidth: 230 }}
            options={[
              { value: 'NEW', label: 'Neu' },
              { value: 'WAITING_UPLOAD', label: 'Wartet auf Upload' },
              { value: 'IN_PROGRESS', label: 'In Bearbeitung' },
              { value: 'WAITING_KREIS', label: 'Warten auf Kreis' },
              { value: 'PAUSED', label: 'Pausiert / Rückfrage' },
              { value: 'REFUSED', label: 'Abgelehnt' },
              { value: 'SUBMITTED', label: 'Beantragt' },
              { value: 'DONE', label: 'Abgeschlossen' },
            ]}
          />
          <Select
            allowClear
            placeholder="Anmeldungsart filtern"
            value={applicationType}
            onChange={(value) => {
              setApplicationType(value);
              load({ applicationType: value });
            }}
            style={{ minWidth: 240 }}
            options={[
              { value: '1', label: 'Neuanmeldung' },
              { value: '2', label: 'Vereinswechsel' },
              { value: '3', label: 'Aus dem Ausland' },
              { value: '4', label: 'Zweitschrift' },
            ]}
          />
          <Checkbox checked={showDone} onChange={(e) => setShowDone(e.target.checked)}>
            Fertige Registrierungen anzeigen
          </Checkbox>
        </div>
        <Table
          rowKey={(r) => r._id}
          dataSource={filteredData}
          columns={[
            { title: 'Name', dataIndex: 'lastName', render: (_:any, r:any) => `${r.firstName} ${r.lastName}` },
            { title: 'Geburtsdatum', dataIndex: 'birthDate', render: (v:string)=> new Date(v).toLocaleDateString() },
            {
              title: 'Typ',
              render: (_: any, r: any) =>
                r?.paper?.originalUploadedAt
                  ? <Tag color="gold">Papieranmeldung</Tag>
                  : <Tag>Online</Tag>,
            },
            {
              title: 'Anmeldungsart',
              render: (_: any, r: any) => {
                const type = Number(
                  r?.eligibilityToPlay?.typeOfApplication ?? r?.eligibility?.typeOfApplication,
                );
                const config: Record<number, { label: string; color: string }> = {
                  1: { label: 'Neuanmeldung', color: 'blue' },
                  2: { label: 'Vereinswechsel', color: 'purple' },
                  3: { label: 'Aus dem Ausland', color: 'cyan' },
                  4: { label: 'Zweitschrift', color: 'default' },
                };
                const item = config[type];
                return item ? <Tag color={item.color}>{item.label}</Tag> : <Tag>Unbekannt</Tag>;
              },
            },
            { title: 'Status', dataIndex: 'status', render: (s:string)=> <Tag>{s}</Tag> },
            { title: 'Aktion', render: (_:any, r:any)=> <a href={`/member/registrations/${r._id}`}>Details</a> },
          ]}
        />
      </Card>
    </MemberLayout>
  );
}
