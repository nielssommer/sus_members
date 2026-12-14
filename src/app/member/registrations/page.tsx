'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, Checkbox, Input, message, Modal, Select, Space, Table, Tag } from 'antd';
import { SettingOutlined } from '@ant-design/icons';
import MemberLayout from '../_components/MemberLayout';
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';
const VIEW_STORAGE_KEY = 'sus.registration-list-view.v1';

type StoredView = {
  q?: string;
  showDone?: boolean;
  status?: string;
  applicationType?: string;
  page?: number;
};

export default function RegistrationsList() {
  const [restoredView] = useState<StoredView>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return JSON.parse(localStorage.getItem(VIEW_STORAGE_KEY) ?? '{}');
    } catch {
      return {};
    }
  });
  const [data, setData] = useState<any[]>([]);
  const [q, setQ] = useState(restoredView.q ?? '');
  const [showDone, setShowDone] = useState(restoredView.showDone ?? false);
  const [status, setStatus] = useState<string | undefined>(restoredView.status);
  const [applicationType, setApplicationType] = useState<string | undefined>(restoredView.applicationType);
  const [page, setPage] = useState(restoredView.page ?? 1);
  const [selectedIds, setSelectedIds] = useState<React.Key[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [department, setDepartment] = useState('Fußball Jugend');
  const [contribution, setContribution] = useState('09 | Fußball Jugend | Mitgliedsbeitrag jährlich | 96,00 / Jahr');
  const [membershipStart, setMembershipStart] = useState(new Date().toISOString().slice(0, 10));
  const [paymentType, setPaymentType] = useState('Überweisung');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = async (filters?: { q?: string; status?: string; applicationType?: string }) => {
    const at = localStorage.getItem('accessToken');
    const params = new URLSearchParams();
    const search = filters && 'q' in filters ? filters.q ?? '' : q;
    if (search.trim()) params.set('q', search.trim());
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
    setSelectedIds([]);
  };
  const loadDfbnetSettings = async () => {
    const token = localStorage.getItem('accessToken');
    const res = await fetch(`${API_BASE}/admin/registrations/dfbnet-settings`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return;
    const settings = await res.json();
    setDepartment(settings.department);
    setContribution(settings.contribution);
    setPaymentType(settings.paymentType);
  };
  useEffect(() => { load(); loadDfbnetSettings(); /* eslint-disable-next-line */ }, []);
  useEffect(() => {
    localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ q, showDone, status, applicationType, page }));
  }, [q, showDone, status, applicationType, page]);

  const filteredData = showDone
    ? data
    : data.filter((r) => status === 'DONE' || String(r?.status).toUpperCase() !== 'DONE');

  const selectedRows = filteredData.filter((row) => selectedIds.includes(row._id));
  const incompleteRows = selectedRows.filter((row) =>
    !row.firstName || !row.lastName || !row.birthDate || !row.address || !(row.postalCode || row.zip) || !row.city
      || (paymentType === 'Lastschrift' && (!((row.bankAccount?.accountHolder ?? row.bankAccount?.accoountHolder)) || !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(String(row.bankAccount?.iban ?? '').replace(/\s/g, '')))),
  );

  const createDfbnetCsv = async () => {
    if (!selectedIds.length) return;
    if (incompleteRows.length) {
      message.error(`${incompleteRows.length} ausgewählte Anmeldung(en) haben unvollständige Pflichtdaten.`);
      return;
    }
    setExporting(true);
    try {
      const at = localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE}/admin/registrations/dfbnet-export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${at}` },
        body: JSON.stringify({ ids: selectedIds, department, contribution, membershipStart, paymentType }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) throw new Error(result?.message ?? 'DFBnet-Export konnte nicht erstellt werden');
      const url = URL.createObjectURL(new Blob([result.csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename;
      link.click();
      URL.revokeObjectURL(url);
      setExportOpen(false);
      message.success(`${selectedIds.length} Mitglied(er) für DFBnet exportiert.`);
      await load();
    } catch (error: any) {
      message.error(error?.message ?? 'DFBnet-Export konnte nicht erstellt werden');
    } finally {
      setExporting(false);
    }
  };

  const markDfbnetImported = async () => {
    if (!selectedIds.length) return;
    try {
      const at = localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE}/admin/registrations/dfbnet-imported`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${at}` },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) throw new Error(result?.message ?? 'Übernahmestatus konnte nicht gespeichert werden');
      message.success('Als in DFBnet übernommen markiert.');
      await load();
    } catch (error: any) {
      message.error(error?.message ?? 'Übernahmestatus konnte nicht gespeichert werden');
    }
  };

  const saveDfbnetSettings = async () => {
    setSavingSettings(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE}/admin/registrations/dfbnet-settings`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ department, contribution, paymentType }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) throw new Error(result?.message ?? 'Vorgaben konnten nicht gespeichert werden');
      setSettingsOpen(false);
      message.success('DFBnet-Vorgaben gespeichert.');
    } catch (error: any) {
      message.error(error?.message ?? 'Vorgaben konnten nicht gespeichert werden');
    } finally { setSavingSettings(false); }
  };

  return (
    <MemberLayout>
      <Card title="Registrierungen">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12, alignItems: 'center' }}>
          <Input.Search placeholder="Name/E-Mail" value={q} onChange={e=>setQ(e.target.value)} onSearch={() => { setPage(1); load({ q }); }} style={{ maxWidth: 360 }} />
          <Select
            allowClear
            placeholder="Status filtern"
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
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
              setPage(1);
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
          <Checkbox checked={showDone} onChange={(e) => { setShowDone(e.target.checked); setPage(1); }}>
            Fertige Registrierungen anzeigen
          </Checkbox>
        </div>
        <Space style={{ marginBottom: 12 }} wrap>
          <Button icon={<SettingOutlined />} onClick={() => setSettingsOpen(true)}>DFBnet-Vorgaben</Button>
          <Button type="primary" disabled={!selectedIds.length} onClick={() => setExportOpen(true)}>
            Auswahl für DFBnet exportieren ({selectedIds.length})
          </Button>
          <Button disabled={!selectedIds.length} onClick={markDfbnetImported}>
            Als in DFBnet übernommen markieren
          </Button>
          {incompleteRows.length > 0 && <Tag color="error">{incompleteRows.length} Auswahl(en) unvollständig</Tag>}
        </Space>
        <Table
          rowKey={(r) => r._id}
          dataSource={filteredData}
          rowSelection={{ selectedRowKeys: selectedIds, onChange: setSelectedIds }}
          pagination={{ current: page, onChange: (nextPage) => setPage(nextPage) }}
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
            {
              title: 'DFBnet',
              render: (_: any, r: any) => r?.dfbnet?.importedAt
                ? <Tag color="success">Übernommen</Tag>
                : r?.dfbnet?.exportedAt
                  ? <Tag color="processing">Exportiert</Tag>
                  : <Tag>Offen</Tag>,
            },
            { title: 'Aktion', render: (_:any, r:any)=> <a href={`/member/registrations/${r._id}`}>Details</a> },
          ]}
        />
        <Modal
          title="DFBnet-CSV vorbereiten"
          open={exportOpen}
          onCancel={() => setExportOpen(false)}
          onOk={createDfbnetCsv}
          okText="CSV herunterladen"
          cancelText="Abbrechen"
          confirmLoading={exporting}
          okButtonProps={{ disabled: !department.trim() || !membershipStart || incompleteRows.length > 0 }}
        >
          <p>Die CSV enthält {selectedIds.length} ausgewählte Mitglied(er). In DFBnet müssen Abteilung und Beitrag exakt so angelegt sein.</p>
          <label>Abteilung</label>
          <Input value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="z. B. Fußball" style={{ margin: '4px 0 12px' }} />
          <label>Beitragsbezeichnung (optional)</label>
          <Input value={contribution} onChange={(event) => setContribution(event.target.value)} placeholder="exakte DFBnet-Bezeichnung" style={{ margin: '4px 0 12px' }} />
          <label>Eintritts- und Beitragsbeginn</label>
          <Input type="date" value={membershipStart} onChange={(event) => setMembershipStart(event.target.value)} style={{ marginTop: 4 }} />
          <label style={{ display: 'block', marginTop: 12 }}>Zahlungsart</label>
          <Select value={paymentType} onChange={setPaymentType} style={{ width: '100%', marginTop: 4 }} options={[
            { value: 'Überweisung', label: 'Überweisung' },
            { value: 'Lastschrift', label: 'Lastschrift' },
            { value: 'Bar', label: 'Bar' },
          ]} />
          {paymentType === 'Lastschrift' && <p style={{ marginTop: 12 }}>Für Lastschrift werden Kontoinhaber und gültige IBAN aus der Anmeldung übernommen. Datensätze ohne diese Angaben sind vom Export ausgeschlossen.</p>}
          {incompleteRows.length > 0 && <p style={{ color: '#cf1322', marginTop: 12 }}>Unvollständige Datensätze: {incompleteRows.map((row) => `${row.firstName} ${row.lastName}`).join(', ')}</p>}
        </Modal>
        <Modal title="DFBnet-Vorgaben" open={settingsOpen} onCancel={() => setSettingsOpen(false)} onOk={saveDfbnetSettings} okText="Speichern" cancelText="Abbrechen" confirmLoading={savingSettings}>
          <p>Diese Werte werden für alle Geschäftsführer beim nächsten DFBnet-Export vorausgefüllt.</p>
          <label>Standard-Abteilung</label>
          <Input value={department} onChange={(event) => setDepartment(event.target.value)} style={{ margin: '4px 0 12px' }} />
          <label>Regelmäßiger Mitgliedsbeitrag</label>
          <Input value={contribution} onChange={(event) => setContribution(event.target.value)} style={{ margin: '4px 0 12px' }} />
          <label>Standard-Zahlungsart</label>
          <Select value={paymentType} onChange={setPaymentType} style={{ width: '100%', marginTop: 4 }} options={[
            { value: 'Überweisung', label: 'Überweisung' }, { value: 'Lastschrift', label: 'Lastschrift' }, { value: 'Bar', label: 'Bar' },
          ]} />
        </Modal>
      </Card>
    </MemberLayout>
  );
}
