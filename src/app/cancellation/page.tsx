'use client';

import React, { useRef, useState } from 'react';
import { Button, Card, Form, Input, Result, Typography, message } from 'antd';
import Signature from '@uiw/react-signature';
import d3ToPng from 'd3-svg-to-png';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

export default function CancellationPage() {
  const [form] = Form.useForm();
  const signatureRef = useRef<any>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    const values = await form.validateFields();
    const svg = signatureRef.current?.svg;
    if (!svg || signatureRef.current?.isEmpty?.()) return message.error('Bitte leisten Sie Ihre Unterschrift.');
    const signature = await d3ToPng(svg, 'cancellation-signature', { scale: 2, format: 'png', download: false, background: 'white' });
    if (!signature) return message.error('Die Unterschrift konnte nicht verarbeitet werden.');
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/cancellations`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, signature }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? 'Kündigung konnte nicht übermittelt werden.');
      setDone(true);
    } catch (error: any) {
      message.error(error?.message ?? 'Kündigung konnte nicht übermittelt werden.');
    } finally { setSaving(false); }
  };

  if (done) return <main style={{ maxWidth: 760, margin: '48px auto', padding: 16 }}><Result status="success" title="Kündigung eingereicht" subTitle="Wir haben Ihren Antrag erhalten und melden uns bei Rückfragen per E-Mail." extra={<Button href="/">Zur Startseite</Button>} /></main>;
  return (
    <main style={{ maxWidth: 760, margin: '32px auto', padding: 16 }}>
      <Card title="Kündigung der Mitgliedschaft">
        <Typography.Paragraph type="secondary">Bitte füllen Sie die Daten vollständig aus. Die Kündigung wird an die Geschäftsstelle weitergeleitet.</Typography.Paragraph>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item label="Nachname" name="lastName" rules={[{ required: true, message: 'Bitte Nachnamen eingeben.' }]}><Input /></Form.Item>
          <Form.Item label="Vorname" name="firstName" rules={[{ required: true, message: 'Bitte Vornamen eingeben.' }]}><Input /></Form.Item>
          <Form.Item label="Geburtsdatum" name="birthDate" rules={[{ required: true, message: 'Bitte Geburtsdatum angeben.' }]}><Input type="date" /></Form.Item>
          <Form.Item label="Anschrift" name="address" rules={[{ required: true, message: 'Bitte Anschrift eingeben.' }]}><Input.TextArea autoSize={{ minRows: 2 }} /></Form.Item>
          <Form.Item label="E-Mail für Rückfragen" name="email" rules={[{ required: true, type: 'email', message: 'Bitte gültige E-Mail-Adresse eingeben.' }]}><Input /></Form.Item>
          <Form.Item label="Passnummer (optional)" name="passNumber"><Input /></Form.Item>
          <Form.Item label="Grund für Austritt (optional)" name="reason"><Input.TextArea autoSize={{ minRows: 2 }} /></Form.Item>
          <Form.Item label="Anmerkungen zur Kündigung (optional)" name="remarks"><Input.TextArea autoSize={{ minRows: 3 }} /></Form.Item>
          <Form.Item label="Unterschrift" required>
            <Signature ref={signatureRef} height={220} style={{ border: '1px dashed #999', width: '100%' }} />
            <Button size="small" style={{ marginTop: 8 }} onClick={() => signatureRef.current?.clear()}>Unterschrift löschen</Button>
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saving}>Kündigung verbindlich einreichen</Button>
        </Form>
      </Card>
    </main>
  );
}
