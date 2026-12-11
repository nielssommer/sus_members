// app/member/registrations/[id]/page.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CopyOutlined, EditOutlined } from '@ant-design/icons';
import { Button, Card, Checkbox, Descriptions, Divider, Empty, Input, List, message, Modal, Popconfirm, Select, Space, Steps, Tabs, Tag, Tooltip, Typography } from 'antd';
import { useParams, useRouter } from 'next/navigation';
import MemberLayout from '../../_components/MemberLayout';
import { MembershipType, gender as Gender, TypeOfApplication, CheckType, RegistrationStatus } from '@/models/enums.model';

const { Title, Text } = Typography;
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

const STATUSES = [
  'Neu',
  'Wartet auf Upload der Unterlagen',
  'In Bearbeitung',
  'Warten auf Bearbeitung beim Kreis',
  'Rückfragen / Bearbeitung pausiert',
  'Abgelehnt',
  'Spielberechtigung beantragt',
  'Abgeschlossen',
] as const;
type StatusType = typeof STATUSES[number];
type StatusLabel = typeof STATUSES[number];

const ENUM_KEYS = Object.values(RegistrationStatus) as RegistrationStatus[];
type StatusEnum = RegistrationStatus;

// Legacy-Werte (alte API/UI-Version) auf aktuelles Enum mappen
const LEGACY_STATUS_TO_CURRENT: Record<string, RegistrationStatus> = {
  WAITING_FOR_UPLOAD: RegistrationStatus.WAITING_UPLOAD,
  WAITING_AT_DISTRICT: RegistrationStatus.WAITING_KREIS,
  ON_HOLD: RegistrationStatus.PAUSED,
  ELIGIBILITY_APPLIED: RegistrationStatus.SUBMITTED,
  COMPLETED: RegistrationStatus.DONE,
};

// Enum -> Label
const ENUM_TO_LABEL: Record<StatusEnum, StatusLabel> = {
  NEW: 'Neu',
  WAITING_UPLOAD: 'Wartet auf Upload der Unterlagen',
  IN_PROGRESS: 'In Bearbeitung',
  WAITING_KREIS: 'Warten auf Bearbeitung beim Kreis',
  PAUSED: 'Rückfragen / Bearbeitung pausiert',
  REFUSED: 'Abgelehnt',
  SUBMITTED: 'Spielberechtigung beantragt',
  DONE: 'Abgeschlossen',
};

// Label -> Enum
const LABEL_TO_ENUM: Record<StatusLabel, StatusEnum> = Object.fromEntries(
  Object.entries(ENUM_TO_LABEL).map(([k, v]) => [v, k as StatusEnum])
) as Record<StatusLabel, StatusEnum>;

// Hilfsfunktionen
const normalizeStatusLabel = (v: any): StatusLabel => {
  if (v == null || v === '') return 'Neu';
  if (typeof v === 'string') {
    const current = LEGACY_STATUS_TO_CURRENT[v] ?? (v as RegistrationStatus);
    // Enum-String?
    if ((ENUM_KEYS as readonly string[]).includes(current as any)) return ENUM_TO_LABEL[current as StatusEnum];
    // Bereits ein Label?
    if ((STATUSES as readonly string[]).includes(v)) return v as StatusLabel;
    // Zahl als String?
    const n = parseInt(v, 10);
    if (!Number.isNaN(n) && STATUSES[n - 1]) return STATUSES[n - 1];
    return 'Neu';
  }
  if (typeof v === 'number') return STATUSES[v - 1] ?? 'Neu';
  return 'Neu';
};

const normalizeStatusEnum = (v: any): StatusEnum | undefined => {
  if (v == null || v === '') return undefined;
  if (typeof v === 'string') {
    const current = LEGACY_STATUS_TO_CURRENT[v] ?? (v as RegistrationStatus);
    if ((ENUM_KEYS as readonly string[]).includes(current as any)) return current as StatusEnum; // schon Enum
    if ((STATUSES as readonly string[]).includes(v)) return LABEL_TO_ENUM[v as StatusLabel]; // Label
    const n = parseInt(v, 10);
    if (!Number.isNaN(n) && STATUSES[n - 1]) return LABEL_TO_ENUM[STATUSES[n - 1]];
    return undefined;
  }
  if (typeof v === 'number') return STATUSES[v - 1] ? LABEL_TO_ENUM[STATUSES[v - 1]] : undefined;
  return undefined;
};

const bool = (v?: boolean) => (v ? 'Ja' : 'Nein');
const val = (v: any) => (v === null || v === undefined || v === '' ? '—' : String(v));

/** Accept ISO dates as well as Mongo extended-JSON dates without rendering "Invalid Date". */
const formatDate = (value: any, withTime = false) => {
  if (value === null || value === undefined || value === '') return '—';
  const unwrapDate = (input: any): any => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
    if ('$date' in input) return unwrapDate(input.$date);
    if ('$numberLong' in input) return input.$numberLong;
    return input instanceof Date ? input : input.valueOf?.();
  };
  const raw = unwrapDate(value);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '—';
  return withTime ? date.toLocaleString() : date.toLocaleDateString();
};

const asNumber = (v: any): number | undefined => {
  if (v === null || v === undefined || v === '') return undefined;
  if (typeof v === 'number') return v;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? undefined : n;
};

const formatGender = (g?: string) => {
  const map: Record<string, string> = { [Gender.MALE]: 'Männlich', [Gender.FEMALE]: 'Weiblich', [Gender.DIVERSE]: 'Divers' };
  return g ? (map[g] ?? String(g)) : '—';
};

const formatMembershipType = (t?: string) => {
  const map: Record<string, string> = { [MembershipType.ACTIVE]: 'Aktiv', [MembershipType.PASSIVE]: 'Passiv' };
  return t ? (map[t] ?? String(t)) : '—';
};

const formatTypeOfApplication = (v?: number | string) => {
  const n = asNumber(v);
  const map: Record<number, string> = {
    [TypeOfApplication.FIRST_ISSUE]: 'Erstausstellung',
    [TypeOfApplication.CLUB_CHANGE]: 'Vereinswechsel',
    [TypeOfApplication.PLAYER_FROM_FOREIGN_COUNTRY]: 'Aus dem Ausland',
    [TypeOfApplication.SECOND_COPY]: 'Zweitschrift',
  };
  return n !== undefined ? (map[n] ?? String(v)) : '—';
};

const formatCheckType = (v?: number | string) => {
  const n = asNumber(v);
  const map: Record<number, string> = {
    [CheckType.BIRTH_CERTIFICATE]: 'Geburtsurkunde',
    [CheckType.CERTIFICATION_BY_OFFICE]: 'Amtliche Bestätigung',
    [CheckType.COPY_OF_BIRTH_CERTIFICATE]: 'Kopie der Geburtsurkunde',
  };
  return n !== undefined ? (map[n] ?? String(v)) : '—';
};

export default function RegistrationDetail() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';
  const [full, setFull] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [remarkText, setRemarkText] = useState('');
  const [remarkVisibility, setRemarkVisibility] = useState<'INTERNAL' | 'EXTERNAL'>('INTERNAL');
  const [remarkAddUploadHint, setRemarkAddUploadHint] = useState(false);
  const [editField, setEditField] = useState<{ label: string; path: string; value: any } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingField, setSavingField] = useState(false);

  const at = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

  const fetchAll = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}/full`, {
        headers: { Authorization: at ? `Bearer ${at}` : '' },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Laden fehlgeschlagen');
      setFull(await res.json());
    } catch (e: any) {
      message.error(e?.message ?? 'Fehler beim Laden');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const r = full?.registration;
  const remarks = full?.remarks ?? [];

  const statusIndex = useMemo(() => {
    if (!r?.status) return 0;
    const idx = STATUSES.findIndex(s => s === normalizeStatusLabel(r.status));
    return idx >= 0 ? idx : 0;
  }, [r?.status]);

  const changeStatus = async (next: StatusLabel) => {
    setSavingStatus(true);
    try {
      const enumVal = normalizeStatusEnum(next);
      if (!enumVal) throw new Error('Unbekannter Statuswert');

      const res = await fetch(`${API_BASE}/admin/registrations/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: at ? `Bearer ${at}` : '',
        },
        body: JSON.stringify({ status: enumVal }), // <<— Enum zur API!
      });
      if (!res.ok) throw new Error('Status konnte nicht aktualisiert werden');
      await fetchAll();
      message.success('Status aktualisiert');
    } catch (e: any) {
      message.error(e?.message ?? 'Fehler beim Aktualisieren');
    } finally {
      setSavingStatus(false);
    }
  };

  const addRemark = async () => {
    if (!remarkText.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}/remarks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: at ? `Bearer ${at}` : '',
        },
        credentials: 'include',
        body: JSON.stringify({
          message: remarkText,
          visibility: remarkVisibility,
          addUploadHint: remarkVisibility === 'EXTERNAL' && remarkAddUploadHint,
        }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) throw new Error(result?.message ?? 'Bemerkung konnte nicht gespeichert werden');
      setRemarkText('');
      setRemarkAddUploadHint(false);
      if (remarkVisibility === 'EXTERNAL' && result?.email?.sent === false) {
        message.warning(`Bemerkung gespeichert, E-Mail aber nicht versendet: ${result.email.error ?? 'Unbekannter Fehler'}`);
      } else {
        message.success(
          remarkVisibility === 'EXTERNAL'
            ? 'Externe Bemerkung gespeichert und E-Mail verschickt'
            : 'Interne Bemerkung gespeichert'
        );
      }
      await fetchAll();
    } catch (e: any) {
      message.error(e?.message ?? 'Fehler beim Speichern der Bemerkung');
    }
  };

  const deleteRegistration = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}`, {
        method: 'DELETE',
        headers: { Authorization: at ? `Bearer ${at}` : '' },
        credentials: 'include',
      });
      if (!res.ok) throw new Error(await res.text());
      message.success('Registrierung gelöscht');
      router.replace('/member/registrations');
    } catch (e: any) {
      message.error(e?.message ?? 'Löschen fehlgeschlagen');
    } finally {
      setDeleting(false);
    }
  };

  const copyAll = async () => {
    if (!r) return;
    const lines: string[] = [];
    const push = (label: string, value: any) => lines.push(`${label}: ${val(value)}`);

    push('Vorname', r.firstName);
    push('Nachname', r.lastName);
    push('Geburtsdatum', r.birthDate && new Date(r.birthDate).toLocaleDateString());
    push('Geburtsort', r.birthCity);
    push('Geschlecht', r.gender);
    push('Mitgliedschaft', r.typeOfMembership);
    push('Eintritt ab', formatDate(r.entryDate));

    push('Adresse', r.address);
    push('PLZ', r.postalCode ?? r.zip ?? r.postcode ?? r.plz);
    push('Ort', r.city);
    push('Telefon', r.phone);
    push('Mobil', r.mobile);
    push('E-Mail', r.email);

    push('Kontoinhaber', r?.bankAccount?.accountHolder || r?.bankAccount?.accoountHolder);
    push('IBAN', r?.bankAccount?.iban);
    push('BIC', r?.bankAccount?.bic);
    push('Bankname', r?.bankAccount?.bankName);
    push('SEPA-Einzug', bool(r?.bankAccount?.checkSEPA));

    push('Haftungsausschluss', bool(r.checkDisclaimerInjuries));
    push('Ehrenkodex', bool(r.checkCoodeOfHonor));
    push('Aufsichtspflicht', bool(r.checkDutyOfSupervision));

    const dp = r?.dataProtection || {};
    push('Kontakt: Telefon', bool(dp.checkContactPhone));
    push('Kontakt: E-Mail', bool(dp.checkContactEmail));
    push('Homepage', bool(dp.checkPublishHomepage));
    push('Facebook', bool(dp.checkPublishFacebook));
    push('Instagram', bool(dp.checkPublishInstagram));
    push('Presse', bool(dp.checkPublishNewspaper));
    push('Sonstiges', bool(dp.checkPublishOtherSocialMedia));
    push('DSGVO (Kind)', bool(dp.checkDataProtection));
    push('Erziehungsberechtigte/r', dp.adultName);
    push('DSGVO (Erwachsene)', bool(dp.checkDataProtectionAdult));
    push('Bildnis', bool(dp.checkPictureConsent));
    push('FUSSBALL.DE', bool(dp.checkPictureConsentFussballDe));
    push('Spielerfoto-Nutzung', bool(dp.checkUseOfPlayerPicture));
    push('Spielberichte', bool(dp.checkGameReports));
    push('Spielerprofil', bool(dp.checkPlayerProfile));

    const h = r?.health || {};
    push('Klassifizierung', h.playClassification);
    push('Keine Erkrankungen', bool(h.checkNoInjuries));
    push('Bedingt tauglich', bool(h.checkInjuries));
    push('Einschränkungen', h.injuries);
    push('Medikamente', h.checkDrugs);
    push('Angaben bestätigt', bool(h.checkHealthClaim));

    const e = r?.eligibilityToPlay || r?.eligibility || {};
    push('Antragsart', e.typeOfApplication);
    push('Nachweisart', e.typeOfCheck);
    push('Passnummer', e.passNo);
    push('Bisheriger Verein', e.oldTeam);
    push('Fußballverband alt', e.oldAssociation);
    push('Austritt am', formatDate(e.exitDate));
    push('Verbandsstrafe besteht', bool(e.existingPenalty));
    push('Strafe ausstehend', bool(e.activePenalty));
    push('Staatsangehörigkeit', e.stateOfOrigin);
    push('Geburtsort', e.birthCity);
    push('Letzter Wohnort Ausland', e.lastCityInForeignCountry);
    push('Land/Staat', e.lastCountry);
    push('In DE seit', formatDate(e.inGermanySince));
    push('Vornamen Eltern', e.firstNameOfFatherAndMother);
    push('Richtigkeit bestätigt', bool(e.checkCorrectness));

    push('E-Mail (Verifizierung)', r.emailForVerification);
    push('Status', r.status);
    push('Angelegt', formatDate(r.createdAt, true));
    push('Aktualisiert', formatDate(r.updatedAt, true));

    await navigator.clipboard.writeText(lines.join('\n'));
    message.success('Alle Daten kopiert.');
  };

  const jsonExport = () => {
    window.open(`${API_BASE}/admin/registrations/${id}/export-json`, '_blank');
  };

  const copyValue = async (value: any) => {
    try {
      await navigator.clipboard.writeText(value === null || value === undefined ? '' : String(value));
      message.success('Feldwert kopiert.');
    } catch {
      message.error('Kopieren war nicht möglich.');
    }
  };

  const openEdit = (label: string, path: string, value: any) => {
    setEditField({ label, path, value });
    const raw = value === null || value === undefined ? '' : String(value);
    const isDate = ['birthDate', 'entryDate', 'exitDate', 'inGermanySince'].includes(path.split('.').at(-1) ?? '');
    setEditValue(isDate ? raw.slice(0, 10) : raw);
  };

  const saveField = async () => {
    if (!editField) return;
    setSavingField(true);
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}/field`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: at ? `Bearer ${at}` : '' },
        credentials: 'include',
        body: JSON.stringify({ path: editField.path, value: editValue }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) throw new Error(result?.message ?? 'Feld konnte nicht gespeichert werden');
      setEditField(null);
      await fetchAll();
      message.success('Feld geändert.');
    } catch (error: any) {
      message.error(error?.message ?? 'Feld konnte nicht gespeichert werden');
    } finally {
      setSavingField(false);
    }
  };

  if (loading) {
    return (
      <MemberLayout>
        <Card>lädt …</Card>
      </MemberLayout>
    );
  }

  if (!r) {
    return (
      <MemberLayout>
        <Card>
          <Empty description="Keine Daten gefunden" />
        </Card>
      </MemberLayout>
    );
  }

  const fileSigned = r.signedApplication;
  const fileApplication = r.application;
  const fileBirth = r.birthCertificate;
  const additionalDocs = Array.isArray(r.additionalDocuments) ? r.additionalDocuments : [];
  const isPaperRegistration = !!(r?.paper?.originalUploadedAt || fileApplication);
  const canDelete = normalizeStatusEnum(r.status) === RegistrationStatus.WAITING_UPLOAD;
  const eligibility = r.eligibilityToPlay || r.eligibility || {};
  const eligibilityPath = r.eligibilityToPlay ? 'eligibilityToPlay' : 'eligibility';
  // Older imports used different names; new registrations consistently use
  // `postalCode`. Keep all variants visible instead of hiding a valid PLZ.
  const postalCode = r.postalCode ?? r.zip ?? r.postcode ?? r.plz;
  const postalCodePath = r.postalCode !== undefined
    ? 'postalCode'
    : r.zip !== undefined
      ? 'zip'
      : '';
  const field = (label: string, path: string, value: any, display = val(value), editable = true) => ({ label, path, value, display, editable });
  const detailSections = [
    ['Allgemein', [
      field('Vorname', 'firstName', r.firstName), field('Nachname', 'lastName', r.lastName),
      field('Geburtsdatum', 'birthDate', r.birthDate, formatDate(r.birthDate)), field('Geburtsort', 'birthCity', r.birthCity),
      field('Geschlecht', 'gender', r.gender, formatGender(r.gender)), field('Mitgliedschaft', 'typeOfMembership', r.typeOfMembership, formatMembershipType(r.typeOfMembership)),
      field('Eintritt ab', 'entryDate', r.entryDate, formatDate(r.entryDate)),
    ]],
    ['Kontakt & Adresse', [
      field('Adresse', 'address', r.address), field('PLZ', postalCodePath, postalCode, val(postalCode), Boolean(postalCodePath)),
      field('Ort', 'city', r.city), field('Telefon', 'phone', r.phone), field('Mobil', 'mobile', r.mobile), field('E-Mail', 'email', r.email),
    ]],
    ['Bankverbindung', [
      field('Kontoinhaber', r?.bankAccount?.accountHolder !== undefined ? 'bankAccount.accountHolder' : 'bankAccount.accoountHolder', r?.bankAccount?.accountHolder ?? r?.bankAccount?.accoountHolder),
      field('IBAN', 'bankAccount.iban', r?.bankAccount?.iban), field('BIC', 'bankAccount.bic', r?.bankAccount?.bic), field('Bankname', 'bankAccount.bankName', r?.bankAccount?.bankName),
      field('SEPA-Einzug', 'bankAccount.checkSEPA', r?.bankAccount?.checkSEPA, bool(r?.bankAccount?.checkSEPA)),
    ]],
    ['Einverständnisse', [
      field('Haftungsausschluss', 'checkDisclaimerInjuries', r.checkDisclaimerInjuries, bool(r.checkDisclaimerInjuries)),
      field('Ehrenkodex', 'checkCoodeOfHonor', r.checkCoodeOfHonor, bool(r.checkCoodeOfHonor)),
      field('Aufsichtspflicht', 'checkDutyOfSupervision', r.checkDutyOfSupervision, bool(r.checkDutyOfSupervision)),
    ]],
    ['Datenschutz', Object.entries({
      'Kontakt: Telefon': ['checkContactPhone', r?.dataProtection?.checkContactPhone], 'Kontakt: E-Mail': ['checkContactEmail', r?.dataProtection?.checkContactEmail],
      Homepage: ['checkPublishHomepage', r?.dataProtection?.checkPublishHomepage], Facebook: ['checkPublishFacebook', r?.dataProtection?.checkPublishFacebook],
      Instagram: ['checkPublishInstagram', r?.dataProtection?.checkPublishInstagram], Presse: ['checkPublishNewspaper', r?.dataProtection?.checkPublishNewspaper],
      Sonstiges: ['checkPublishOtherSocialMedia', r?.dataProtection?.checkPublishOtherSocialMedia], 'DSGVO (Kind)': ['checkDataProtection', r?.dataProtection?.checkDataProtection],
      'Erziehungsberechtigte/r': ['adultName', r?.dataProtection?.adultName], 'DSGVO (Erwachsene)': ['checkDataProtectionAdult', r?.dataProtection?.checkDataProtectionAdult],
      Bildnis: ['checkPictureConsent', r?.dataProtection?.checkPictureConsent], 'FUSSBALL.DE': ['checkPictureConsentFussballDe', r?.dataProtection?.checkPictureConsentFussballDe],
      'Spielerfoto-Nutzung': ['checkUseOfPlayerPicture', r?.dataProtection?.checkUseOfPlayerPicture], Spielberichte: ['checkGameReports', r?.dataProtection?.checkGameReports],
      Spielerprofil: ['checkPlayerProfile', r?.dataProtection?.checkPlayerProfile],
    }).map(([label, pair]) => {
      const [key, value] = pair as [string, any];
      return field(label, `dataProtection.${key}`, value, typeof value === 'boolean' ? bool(value) : val(value));
    })],
    ['Gesundheit', [
      field('Klassifizierung', 'health.playClassification', r?.health?.playClassification), field('Keine Erkrankungen', 'health.checkNoInjuries', r?.health?.checkNoInjuries, bool(r?.health?.checkNoInjuries)),
      field('Bedingt tauglich', 'health.checkInjuries', r?.health?.checkInjuries, bool(r?.health?.checkInjuries)), field('Einschränkungen', 'health.injuries', r?.health?.injuries),
      field('Medikamente', 'health.checkDrugs', r?.health?.checkDrugs), field('Angaben bestätigt', 'health.checkHealthClaim', r?.health?.checkHealthClaim, bool(r?.health?.checkHealthClaim)),
    ]],
    ['Spielberechtigung', [
      field('Antragsart', `${eligibilityPath}.typeOfApplication`, eligibility.typeOfApplication, formatTypeOfApplication(eligibility.typeOfApplication)),
      field('Nachweisart', `${eligibilityPath}.typeOfCheck`, eligibility.typeOfCheck, formatCheckType(eligibility.typeOfCheck)), field('Passnummer', `${eligibilityPath}.passNo`, eligibility.passNo),
      field('Bisheriger Verein', `${eligibilityPath}.oldTeam`, eligibility.oldTeam), field('Alter Verband', `${eligibilityPath}.oldAssociation`, eligibility.oldAssociation),
      field('Austritt am', `${eligibilityPath}.exitDate`, eligibility.exitDate, formatDate(eligibility.exitDate)), field('Verbandsstrafe besteht', `${eligibilityPath}.existingPenalty`, eligibility.existingPenalty, bool(eligibility.existingPenalty)),
      field('Strafe ausstehend', `${eligibilityPath}.activePenalty`, eligibility.activePenalty, bool(eligibility.activePenalty)), field('Staatsangehörigkeit', `${eligibilityPath}.stateOfOrigin`, eligibility.stateOfOrigin),
      field('Geburtsort', `${eligibilityPath}.birthCity`, eligibility.birthCity), field('Letzter Wohnort Ausland', `${eligibilityPath}.lastCityInForeignCountry`, eligibility.lastCityInForeignCountry),
      field('Land/Staat', `${eligibilityPath}.lastCountry`, eligibility.lastCountry), field('In DE seit', `${eligibilityPath}.inGermanySince`, eligibility.inGermanySince, formatDate(eligibility.inGermanySince)),
      field('Vornamen Eltern', `${eligibilityPath}.firstNameOfFatherAndMother`, eligibility.firstNameOfFatherAndMother), field('Richtigkeit bestätigt', `${eligibilityPath}.checkCorrectness`, eligibility.checkCorrectness, bool(eligibility.checkCorrectness)),
    ]],
    ['System', [
      field('Erfassung', '', isPaperRegistration ? 'Papieranmeldung' : 'Online-Anmeldung', isPaperRegistration ? 'Papieranmeldung' : 'Online-Anmeldung', false),
      field('E-Mail (Verifizierung)', 'emailForVerification', r.emailForVerification), field('Status', '', r.status, val(r.status), false),
      field('Angelegt', '', r.createdAt, formatDate(r.createdAt, true), false), field('Aktualisiert', '', r.updatedAt, formatDate(r.updatedAt, true), false), field('Registrierungs-ID', '', r._id, val(r._id), false),
    ]],
  ] as const;

  return (
    <MemberLayout>
      <Card
        title={
          <Space>
            <span>{r.firstName} {r.lastName}</span>
            {isPaperRegistration ? <Tag color="gold">Papieranmeldung</Tag> : <Tag color="blue">Online</Tag>}
            <Tag>{normalizeStatusLabel(r.status)}</Tag>
          </Space>
        }
      >
        <Tabs
          defaultActiveKey="status"
          items={[
            {
              key: 'status',
              label: 'Status',
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size="large">
                  <Steps
                    direction="vertical"
                    current={statusIndex}
                    items={STATUSES.map((s) => ({ title: s }))}
                  />
                  <Space>
                    <Text>Bearbeitungsstatus ändern:</Text>
                    <Select<StatusLabel>
                      style={{ minWidth: 320 }}
                      value={normalizeStatusLabel(r.status)}                 // Anzeige: Label
                      onChange={changeStatus}                                // wir mappen in der Funktion
                      options={STATUSES.map((s) => ({ value: s, label: s }))} // Labels bleiben gleich
                      loading={savingStatus}
                    />
                    <Popconfirm
                      title="Registrierung löschen?"
                      description="Nur im Status 'Wartet auf Upload' erlaubt."
                      okText="Löschen"
                      cancelText="Abbrechen"
                      okButtonProps={{ danger: true, loading: deleting }}
                      onConfirm={deleteRegistration}
                      disabled={!canDelete}
                    >
                      <Button danger disabled={!canDelete} loading={deleting}>
                        Registrierung löschen
                      </Button>
                    </Popconfirm>
                  </Space>
                </Space>
              ),
            },
            {
              key: 'signatures',
              label: 'Unterschriften',
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size="large">
                  <div>
                    <Title level={5}>Spieler/in</Title>
                    <img
                      src={`${API_BASE}/admin/registrations/${id}/signature/player`}
                      alt="Unterschrift Spieler/in"
                      style={{ maxWidth: '100%', border: '1px solid #eee' }}
                    />
                  </div>
                  <div>
                    <Title level={5}>Erziehungsberechtigte/r</Title>
                    <img
                      src={`${API_BASE}/admin/registrations/${id}/signature/adult`}
                      alt="Unterschrift Erziehungsberechtigte/r"
                      style={{ maxWidth: '100%', border: '1px solid #eee' }}
                    />
                  </div>
                </Space>
              ),
            },
            {
              key: 'docs',
              label: 'Dokumente',
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size="large">
                  <div>
                    <Title level={5}>Antrag (signiert/hochgeladen)</Title>
                    {fileSigned || fileApplication ? (
                      <>
                        <Text type="secondary">
                          {(fileSigned?.filename || fileApplication?.filename)} · {((fileSigned?.size ?? fileApplication?.size) ?? 0).toLocaleString()} Bytes
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <iframe
                            src={`${API_BASE}/admin/registrations/${id}/files/${fileSigned ? 'signed-application' : 'application'}`}
                            style={{ width: '100%', height: 520, border: '1px solid #eee' }}
                          />
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <a
                            href={`${API_BASE}/admin/registrations/${id}/files/${fileSigned ? 'signed-application' : 'application'}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            In neuem Tab öffnen
                          </a>
                        </div>
                      </>
                    ) : (
                      <Text type="secondary">Kein Dokument vorhanden</Text>
                    )}
                  </div>

                  <Divider />

                  <div>
                    <Title level={5}>Papier-Anmeldung (Original)</Title>
                    {fileApplication ? (
                      <>
                        <Text type="secondary">
                          {fileApplication.filename} · {(fileApplication.size ?? 0).toLocaleString()} Bytes
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <iframe
                            src={`${API_BASE}/admin/registrations/${id}/files/application`}
                            style={{ width: '100%', height: 520, border: '1px solid #eee' }}
                          />
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <a href={`${API_BASE}/admin/registrations/${id}/files/application`} target="_blank" rel="noreferrer">In neuem Tab öffnen</a>
                        </div>
                      </>
                    ) : (
                      <Text type="secondary">Kein Dokument vorhanden</Text>
                    )}
                  </div>

                  <Divider />

                  <div>
                    <Title level={5}>Geburtsurkunde</Title>
                    {fileBirth ? (
                      <>
                        <Text type="secondary">
                          {fileBirth.filename} · {(fileBirth.size ?? 0).toLocaleString()} Bytes
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <iframe
                            src={`${API_BASE}/admin/registrations/${id}/files/birth-certificate`}
                            style={{ width: '100%', height: 520, border: '1px solid #eee' }}
                          />
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <a href={`${API_BASE}/admin/registrations/${id}/files/birth-certificate`} target="_blank" rel="noreferrer">In neuem Tab öffnen</a>
                        </div>
                      </>
                    ) : (
                      <Text type="secondary">Kein Dokument vorhanden</Text>
                    )}
                  </div>

                  <Divider />

                  <div>
                    <Title level={5}>Zusätzliche DFB-Unterlagen</Title>
                    {additionalDocs.length > 0 ? (
                      <Space direction="vertical" style={{ width: '100%' }} size="middle">
                        {additionalDocs.map((doc: any, idx: number) => (
                          <Card key={`${doc?.filename ?? 'doc'}-${idx}`} size="small" title={doc?.filename || `Dokument ${idx + 1}`}>
                            <Text type="secondary">
                              {(doc?.size ?? 0).toLocaleString()} Bytes
                            </Text>
                            <div style={{ marginTop: 8 }}>
                              <iframe
                                src={`${API_BASE}/admin/registrations/${id}/files/additional/${idx}`}
                                style={{ width: '100%', height: 520, border: '1px solid #eee' }}
                              />
                            </div>
                            <div style={{ marginTop: 8 }}>
                              <a href={`${API_BASE}/admin/registrations/${id}/files/additional/${idx}`} target="_blank" rel="noreferrer">
                                In neuem Tab öffnen
                              </a>
                            </div>
                          </Card>
                        ))}
                      </Space>
                    ) : (
                      <Text type="secondary">Keine zusätzlichen Unterlagen vorhanden</Text>
                    )}
                  </div>
                </Space>
              ),
            },
            {
              key: 'remarks',
              label: 'Bemerkungen',
              children: (
                <Space direction="vertical" style={{ width: '100%' }}>
                  <List
                    header={<b>Verlauf</b>}
                    dataSource={remarks}
                    locale={{ emptyText: 'Keine Bemerkungen' }}
                    renderItem={(m: any) => (
                      <List.Item>
                        <List.Item.Meta
                          title={`${new Date(m.createdAt).toLocaleString()} — ${m.visibility} — ${m.authorName || m.authorEmail || 'Unbekannt'}`}
                          description={m.message}
                        />
                      </List.Item>
                    )}
                  />
                  <Divider />
                  <Space.Compact style={{ width: '100%' }}>
                    <Select
                      value={remarkVisibility}
                      onChange={setRemarkVisibility}
                      style={{ width: 220 }}
                      options={[
                        { value: 'INTERNAL', label: 'Intern' },
                        { value: 'EXTERNAL', label: 'Extern (E-Mail an Erziehungsberechtigte)' },
                      ]}
                    />
                    <Input.TextArea
                      value={remarkText}
                      onChange={(e) => setRemarkText(e.target.value)}
                      placeholder="Bemerkung hinzufügen…"
                      autoSize={{ minRows: 2, maxRows: 6 }}
                    />
                  </Space.Compact>
                  <div>
                    <Checkbox
                      checked={remarkAddUploadHint}
                      disabled={remarkVisibility !== 'EXTERNAL'}
                      onChange={(e) => setRemarkAddUploadHint(e.target.checked)}
                    >
                      Upload-Hinweis zur E-Mail hinzufügen (Link zur Upload-Seite)
                    </Checkbox>
                  </div>
                  <div>
                    <Button type="primary" onClick={addRemark} disabled={!remarkText.trim()}>
                      Speichern
                    </Button>
                  </div>
                </Space>
              ),
            },
            {
              key: 'all',
              label: 'Alle Daten',
              children: (
                <div style={{ display: 'grid', gap: 16 }}>
                  <Space>
                    <Button onClick={copyAll}>Alles kopieren</Button>
                    <Button type="primary" onClick={jsonExport}>JSON exportieren</Button>
                  </Space>

                  {detailSections.map(([title, fields]) => (
                    <Descriptions key={title} title={title} bordered column={1} size="small">
                      {fields.map((item) => (
                        <Descriptions.Item key={item.label} label={item.label}>
                          <Space size={4} wrap>
                            <span>{item.display}</span>
                            <Tooltip title="Wert kopieren">
                              <Button type="text" size="small" icon={<CopyOutlined />} onClick={() => copyValue(item.display)} />
                            </Tooltip>
                            {item.editable && (
                              <Tooltip title="Wert ändern">
                                <Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEdit(item.label, item.path, item.value)} />
                              </Tooltip>
                            )}
                          </Space>
                        </Descriptions.Item>
                      ))}
                    </Descriptions>
                  ))}

                </div>
              ),
            },
          ]}
        />
      </Card>
      <Modal
        title={editField ? `${editField.label} ändern` : 'Feld ändern'}
        open={!!editField}
        onCancel={() => setEditField(null)}
        onOk={saveField}
        okText="Änderung speichern"
        cancelText="Abbrechen"
        confirmLoading={savingField}
        destroyOnClose
      >
        <Text type="secondary">Die Änderung überschreibt den bisher gespeicherten Wert.</Text>
        <Input.TextArea
          value={editValue}
          onChange={(event) => setEditValue(event.target.value)}
          autoSize={{ minRows: 2, maxRows: 6 }}
          style={{ marginTop: 12 }}
        />
      </Modal>
    </MemberLayout>
  );
}
