import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { api } from '../api';
import { useI18n } from '../i18n';
import { roleKeys } from '../labels';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorText,
  Field,
  Input,
  PageHeader,
  Select,
  Switch,
} from '../components/ui';
import type { Role, UserRecord } from '../types';
import { MessagesTab, SettingsTab } from './admin/SettingsTabs';

// ─── Tabs ─────────────────────────────────────────────────────────────────────

type Tab = 'users' | 'messages' | 'settings' | 'roles';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'users',    label: 'الحسابات',           icon: 'users' },
  { id: 'roles',    label: 'الصلاحيات',           icon: 'lock' },
  { id: 'messages', label: 'رسائل التبليغ',       icon: 'chat' },
  { id: 'settings', label: 'إعدادات التطبيق',     icon: 'sliders' },
];

const ROLES: Role[] = ['ADMIN', 'COORDINATOR', 'DRIVER'];
const emptyForm = { name: '', email: '', phone: '', password: '', role: 'DRIVER' as Role };

// ─── Users Tab ────────────────────────────────────────────────────────────────

type Editing = { mode: 'create' } | { mode: 'edit'; user: UserRecord } | null;

function UsersTab() {
  const { t } = useI18n();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState(emptyForm);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'' | Role>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rowError, setRowError] = useState('');

  const load = () => {
    setLoading(true);
    api.users.list().then(setUsers).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return users.filter((u) => (!role || u.role === role) && (!n || `${u.name} ${u.email} ${u.phone ?? ''}`.toLowerCase().includes(n)));
  }, [users, q, role]);

  const openCreate = () => {
    setForm(emptyForm);
    setError('');
    setEditing({ mode: 'create' });
  };
  const openEdit = (u: UserRecord) => {
    setForm({ name: u.name, email: u.email, phone: u.phone ?? '', password: '', role: u.role });
    setError('');
    setEditing({ mode: 'edit', user: u });
  };

  const save = async () => {
    if (!editing) return;
    setError('');
    setBusy(true);
    try {
      if (editing.mode === 'create') {
        await api.users.create({ ...form });
      } else {
        const payload: Record<string, unknown> = { name: form.name, phone: form.phone };
        if (form.role !== editing.user.role) payload.role = form.role;
        if (form.password.length >= 6) payload.password = form.password;
        await api.users.update(editing.user.id, payload);
      }
      setEditing(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  // The switch moves at once and the server has the last word: if it refuses, the switch goes back and says why.
  const toggleActive = async (u: UserRecord, next: boolean) => {
    setRowError('');
    setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, active: next } : x)));
    try {
      await api.users.update(u.id, { active: next });
    } catch (e) {
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, active: u.active } : x)));
      setRowError(`${t('users.saveFailed')}: ${e instanceof Error ? e.message : ''}`);
    }
  };

  const creating = editing?.mode === 'create';
  const valid = creating ? !!form.name && !!form.email && form.password.length >= 6 : !!form.name && (!form.password || form.password.length >= 6);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 md:max-w-sm">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('users.search')} aria-label={t('users.search')} className="ps-9" data-testid="users-search" />
        </div>
        <Select value={role} onChange={(e) => setRole(e.target.value as '' | Role)} aria-label={t('users.role')} className="!w-auto max-md:!w-full" data-testid="users-role">
          <option value="">{t('users.allRoles')}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(roleKeys[r])}
            </option>
          ))}
        </Select>
        <Button onClick={openCreate} className="ms-auto" data-testid="user-new">
          <Icon name="plus" className="h-4 w-4" />
          {t('users.new')}
        </Button>
      </div>

      <ErrorText>{rowError}</ErrorText>

      <Card flat className="overflow-hidden">
        {loading ? (
          <EmptyState text={t('common.loading')} />
        ) : rows.length === 0 ? (
          <EmptyState text={t('users.noMatch')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-cards w-full text-sm" data-testid="users-table">
              <thead>
                <tr>
                  <th>{t('users.name')}</th>
                  <th>{t('users.email')}</th>
                  <th>{t('users.phone')}</th>
                  <th>{t('users.role')}</th>
                  <th>{t('users.activeToggle')}</th>
                  <th>
                    <span className="sr-only">{t('users.action')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium text-fg">{u.name}</td>
                    <td className="text-muted tnum" dir="ltr">
                      {u.email}
                    </td>
                    <td className="text-muted tnum" dir="ltr">
                      {u.phone ?? '—'}
                    </td>
                    <td>
                      <Badge tone={u.role === 'ADMIN' ? 'assigned' : u.role === 'COORDINATOR' ? 'warn' : 'scheduled'} dot={false}>
                        {t(roleKeys[u.role])}
                      </Badge>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-2">
                        <Switch checked={u.active} onChange={(next) => toggleActive(u, next)} aria-label={`${t('users.activeToggle')}: ${u.name}`} data-testid={`user-active-${u.id}`} />
                        <span className="text-xs text-muted">{u.active ? t('users.enabled') : t('users.disabled')}</span>
                      </span>
                    </td>
                    <td>
                      <Button size="sm" variant="secondary" onClick={() => openEdit(u)} data-testid={`user-edit-${u.id}`}>
                        {t('common.edit')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* One editor for both: opens from the left edge */}
      <Drawer
        open={!!editing}
        title={creating ? t('users.createTitle') : t('users.editTitle')}
        onClose={() => setEditing(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={save} disabled={!valid} loading={busy} data-testid="user-save">
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <ErrorText>{error}</ErrorText>
          <Field label={t('users.name')}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="user-name" />
          </Field>
          <Field label={t('users.email')}>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} dir="ltr" disabled={!creating} data-testid="user-email" />
          </Field>
          <Field label={t('users.phone')}>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" />
          </Field>
          <Field label={t('users.password')} hint={creating ? undefined : t('users.passwordKeep')}>
            <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} dir="ltr" data-testid="user-password" />
          </Field>
          <Field label={t('users.role')} hint={t('users.roleHint')}>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(roleKeys[r])}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Drawer>
    </div>
  );
}

// ─── Roles Tab ────────────────────────────────────────────────────────────────

function RolesTab() {
  const roleDesc: Record<Role, { label: string; desc: string; perms: string[] }> = {
    ADMIN: {
      label: 'مدير النظام',
      desc: 'أعلى مستوى من الصلاحيات. يملك تحكماً كاملاً في جميع أقسام التطبيق.',
      perms: [
        'إنشاء / تعديل / حذف الحسابات وتغيير أدوارها',
        'إنشاء / تعديل / حذف الرحلات',
        'إدارة السائقين والمركبات',
        'تعديل الإعدادات العامة ورسائل التبليغ',
        'الوصول إلى جميع التقارير ولوحة التحكم',
        'تفعيل / تعطيل أي حساب',
      ],
    },
    COORDINATOR: {
      label: 'منسّق',
      desc: 'صلاحية تنظيمية. يدير الرحلات والتنسيق اليومي دون صلاحيات إدارة الحسابات.',
      perms: [
        'إنشاء / تعديل / حذف الرحلات',
        'إسناد السائقين والمركبات للرحلات',
        'إرسال تبليغات واتساب للمرضى',
        'عرض قائمة السائقين والمركبات (بدون تعديل)',
        'عرض لوحة التحكم والتقويم',
      ],
    },
    DRIVER: {
      label: 'سائق',
      desc: 'صلاحية محدودة. يرى رحلاته فقط ويحدّث حالتها.',
      perms: [
        'عرض الرحلات المخصصة له فقط',
        'تحديث حالة الرحلة (في الطريق / وصلت / تمت)',
        'إرسال موقعه الحالي (اختياري)',
      ],
    },
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        الأدوار الوظيفية ثابتة في النظام. يمكن تغيير دور أي مستخدم من تبويب <strong>الحسابات</strong>.
      </p>
      {ROLES.map((role) => {
        const info = roleDesc[role];
        return (
          <Card key={role} flat className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-base font-bold text-fg">{info.label}</span>
              <code className="rounded bg-surface2 px-2 py-0.5 text-xs text-muted">{role}</code>
            </div>
            <p className="mb-3 text-sm text-muted">{info.desc}</p>
            <ul className="space-y-1">
              {info.perms.map((p, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-fg">
                  <Icon name="check" className="mt-0.5 h-4 w-4 text-emerald-600" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

// ─── Main Administration Page ─────────────────────────────────────────────────

export function Administration() {
  const [activeTab, setActiveTab] = useState<Tab>('users');

  return (
    <div className="space-y-5">
      <PageHeader
        title="الإدارة"
        subtitle="إدارة الحسابات والصلاحيات والإعدادات العامة للتطبيق"
      />

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm transition max-md:min-h-11 ${
              activeTab === tab.id ? 'border-[var(--accent)] font-semibold text-fg' : 'border-transparent font-medium text-muted hover:text-fg'
            }`}
          >
            <Icon name={tab.icon} className="h-4 w-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'users'    && <UsersTab />}
      {activeTab === 'roles'    && <RolesTab />}
      {activeTab === 'messages' && <MessagesTab />}
      {activeTab === 'settings' && <SettingsTab />}
    </div>
  );
}
