import './pages.css'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useI18n } from '../i18n'
import type { MessageKey } from '../i18n'
import { GoogleOrganizationCard } from '../components/google/GoogleConnectionsCard'
import { FONT_OPTIONS } from '../lib/editor/fonts'
import type {
  MyInvitation,
  OrganizationDocumentLook,
  OrganizationInvitation,
  OrganizationMember,
  OrganizationProfile,
  OrganizationRole,
  OrganizationType,
} from '../lib/repositories'
import { isFixtureDataSource } from '../lib/repositories'
import { ApiError } from '../lib/api'
import { canEditOrganization, EMPTY_ORGANIZATION } from '../lib/organization/profile'
import {
  useAnswerInvitation,
  useMyInvitations,
  useOrganization,
  useOrganizationInvitations,
  useOrganizationMemberAction,
  useOrganizationMembers,
  useUpdateOrganization,
} from '../hooks/use-organization'
import { useFormatDate } from '../hooks/use-format-date'
import { useSession } from '../session/use-session'
import { useMediaUrls, useSetOrganizationLogo } from '../hooks/use-media'
import { ImagePicker } from '../components/media/ImagePicker'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  Input,
  LoadingState,
  PanelError,
  Select,
  useToast,
} from '../components/ui'

const MAX_HEADER_LINES = 4
const MAX_SIGNATORIES = 10

/**
 * Organization profile ("business memory"): details, letterhead,
 * signatories and bank details fill documents automatically; members share
 * them. Owners and admins edit; members see the profile read-only.
 */
export default function OrganizationPage() {
  const { t } = useI18n()
  const toast = useToast()
  const organization = useOrganization()
  const saveProfile = useUpdateOrganization()

  const [form, setForm] = useState<OrganizationProfile | null>(null)

  // Seed the form once the profile resolves; a missing profile starts blank.
  useEffect(() => {
    if (form === null && organization.data !== undefined) {
      setForm(organization.data ?? EMPTY_ORGANIZATION)
    }
  }, [organization.data, form])

  if (organization.isPending) {
    return <LoadingState full label={t('common.loading')} />
  }

  if (organization.isError) {
    return (
      <div className="page">
        <PanelError onRetry={() => void organization.refetch()} />
      </div>
    )
  }

  const exists = organization.data !== null
  const editable = canEditOrganization(organization.data ?? null)
  const profile = form ?? EMPTY_ORGANIZATION

  const update = (patch: Partial<OrganizationProfile>) => {
    setForm((current) => ({ ...(current ?? EMPTY_ORGANIZATION), ...patch }))
  }

  // The logo saves on its own (LogoCard), so it never makes the form dirty.
  const withoutLogo = ({ logoMediaId: _logo, ...rest }: OrganizationProfile) => rest
  const dirty =
    form !== null && JSON.stringify(withoutLogo(form)) !== JSON.stringify(withoutLogo(organization.data ?? EMPTY_ORGANIZATION))

  const handleSave = async () => {
    if (!form) return
    try {
      const saved = await saveProfile.mutateAsync({
        ...form,
        letterhead: {
          headerLines: form.letterhead.headerLines.map((line) => line.trim()).filter(Boolean),
          footerLine: form.letterhead.footerLine.trim(),
        },
        signatories: form.signatories.filter((s) => s.fullName.trim()),
      })
      setForm(saved)
      toast.push(t(exists ? 'organization.saved' : 'organization.created'), { variant: 'success' })
    } catch (error) {
      toast.push(error instanceof ApiError && error.status === 400 ? error.message : t('common.error'), {
        variant: 'error',
      })
    }
  }

  const headerLines = profile.letterhead.headerLines
  const setHeaderLine = (index: number, value: string) => {
    const lines = [...headerLines]
    lines[index] = value
    update({ letterhead: { ...profile.letterhead, headerLines: lines } })
  }

  return (
    <div className="page org-page">
      <header className="page__header">
        <h1 className="page__title">
          {t('organization.title')}
          {isFixtureDataSource() ? (
            <Badge variant="warning" className="page__title-badge">
              {t('dev.badge')}
            </Badge>
          ) : null}
        </h1>
        <p className="page__subtitle">{t('organization.subtitle')}</p>
      </header>

      <InvitationsForYou
        hasOrganization={exists}
        // Joining switches to the new organization: start the form again from its profile.
        onJoined={() => setForm(null)}
      />

      {!exists ? <p className="org-note">{t('organization.createHint')}</p> : null}
      {!editable ? <p className="org-note" data-testid="org-read-only">{t('organization.readOnly')}</p> : null}

      <form
        className="org-form"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSave()
        }}
      >
        <fieldset className="org-form__fieldset" disabled={!editable}>
          <Card>
            <CardTitle>{t('organization.section.profile')}</CardTitle>
            <CardBody>
              <div className="org-form__grid">
                <Input
                  id="org-name"
                  label={t('organization.name')}
                  value={profile.name}
                  onChange={(event) => update({ name: event.target.value })}
                  required
                  maxLength={200}
                  autoComplete="organization"
                />
                <Input
                  id="org-legal-name"
                  label={t('organization.legalName')}
                  value={profile.legalName}
                  onChange={(event) => update({ legalName: event.target.value })}
                  maxLength={200}
                />
                <Select
                  id="org-type"
                  label={t('organization.type')}
                  value={profile.type}
                  onChange={(event) => update({ type: event.target.value as OrganizationType })}
                  options={[
                    { value: 'print_shop', label: t('orgType.printShop') },
                    { value: 'office', label: t('orgType.office') },
                    { value: 'personal', label: t('orgType.personal') },
                  ]}
                />
                <Input
                  id="org-tin"
                  label={t('organization.tin')}
                  hint={t('organization.tinHint')}
                  hintMode="focus"
                  value={profile.tin}
                  onChange={(event) => update({ tin: event.target.value })}
                  inputMode="numeric"
                  pattern="[0-9 \-]*"
                  maxLength={20}
                />
                <Input
                  id="org-address"
                  label={t('organization.address')}
                  value={profile.address}
                  onChange={(event) => update({ address: event.target.value })}
                  maxLength={300}
                  autoComplete="street-address"
                />
                <Input
                  id="org-phone"
                  label={t('organization.phone')}
                  value={profile.phone}
                  onChange={(event) => update({ phone: event.target.value })}
                  maxLength={40}
                  autoComplete="tel"
                  inputMode="tel"
                />
                <Input
                  id="org-email"
                  type="email"
                  label={t('organization.email')}
                  value={profile.email}
                  onChange={(event) => update({ email: event.target.value })}
                  maxLength={200}
                  autoComplete="email"
                  inputMode="email"
                />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardTitle info={t('organization.letterheadHint')}>{t('organization.section.letterhead')}</CardTitle>
            <CardBody>
              <div className="org-form__stack">
                {Array.from({ length: Math.min(headerLines.length + 1, MAX_HEADER_LINES) }, (_, index) => (
                  <Input
                    key={index}
                    id={`org-header-${index}`}
                    label={t('organization.headerLine', { n: String(index + 1) })}
                    value={headerLines[index] ?? ''}
                    onChange={(event) => setHeaderLine(index, event.target.value)}
                    maxLength={200}
                  />
                ))}
                <Input
                  id="org-footer"
                  label={t('organization.footerLine')}
                  value={profile.letterhead.footerLine}
                  onChange={(event) =>
                    update({ letterhead: { ...profile.letterhead, footerLine: event.target.value } })
                  }
                  maxLength={200}
                />
              </div>
              {headerLines.some((line) => line.trim()) || profile.letterhead.footerLine.trim() ? (
                <div className="org-letterhead-preview" aria-label={t('organization.letterheadPreview')}>
                  <div className="org-letterhead-preview__header">
                    {headerLines
                      .filter((line) => line.trim())
                      .map((line, index) => (
                        <p key={index} className={index === 0 ? 'org-letterhead-preview__name' : undefined}>
                          {line}
                        </p>
                      ))}
                  </div>
                  <div className="org-letterhead-preview__body" aria-hidden="true" />
                  {profile.letterhead.footerLine.trim() ? (
                    <p className="org-letterhead-preview__footer">{profile.letterhead.footerLine}</p>
                  ) : null}
                </div>
              ) : null}
            </CardBody>
          </Card>

          <Card data-testid="org-document-look">
            <CardTitle info={t('look.orgHint')}>{t('look.title')}</CardTitle>
            <CardBody>
              <div className="org-form__stack">
                <p className="org-note org-note--inline" data-testid="org-look-mode">
                  {t(profile.type === 'print_shop' ? 'look.modeShop' : 'look.modeOrganization')}
                </p>
                <label className="org-check">
                  <input
                    type="checkbox"
                    checked={profile.documentLook?.autoStyle !== false}
                    onChange={(event) =>
                      update({ documentLook: { customerFooter: '', ...profile.documentLook, autoStyle: event.target.checked } })
                    }
                    data-testid="org-look-auto"
                  />
                  <span>{t('look.autoStyle')}</span>
                </label>
                {profile.type !== 'print_shop' ? (
                  <label className="org-check">
                    <input
                      type="checkbox"
                      checked={profile.documentLook?.alwaysLetterhead === true}
                      onChange={(event) =>
                        update({
                          documentLook: { autoStyle: true, customerFooter: '', ...profile.documentLook, alwaysLetterhead: event.target.checked },
                        })
                      }
                      data-testid="org-look-always-letterhead"
                    />
                    <span>{t('look.alwaysLetterhead')}</span>
                  </label>
                ) : null}
                <Select
                  id="org-house-font"
                  label={t('look.houseFont')}
                  hint={t('look.houseFontHint')}
                  value={profile.documentLook?.houseFont ?? ''}
                  options={[
                    { value: '', label: t('look.houseFontNone') },
                    ...FONT_OPTIONS.map((option) => ({ value: option.key, label: t(`editor.font_${option.key}` as MessageKey) })),
                  ]}
                  onChange={(event) =>
                    update({
                      documentLook: {
                        autoStyle: true,
                        customerFooter: '',
                        ...profile.documentLook,
                        houseFont: event.target.value as NonNullable<OrganizationDocumentLook['houseFont']>,
                      },
                    })
                  }
                  data-testid="org-look-font"
                />
                <label className="org-check">
                  <input
                    type="checkbox"
                    checked={profile.documentLook?.lockLook === true}
                    onChange={(event) =>
                      update({ documentLook: { autoStyle: true, customerFooter: '', ...profile.documentLook, lockLook: event.target.checked } })
                    }
                    data-testid="org-look-lock"
                  />
                  <span>
                    {t('look.lockLook')}
                    <small className="org-check__hint">{t('look.lockLookHint')}</small>
                  </span>
                </label>
                {profile.type === 'print_shop' ? (
                  <Input
                    id="org-customer-footer"
                    label={t('look.customerFooter')}
                    hint={t('look.customerFooterHint')}
                    value={profile.documentLook?.customerFooter ?? ''}
                    onChange={(event) =>
                      update({ documentLook: { autoStyle: true, ...profile.documentLook, customerFooter: event.target.value } })
                    }
                    maxLength={200}
                    data-testid="org-look-footer"
                  />
                ) : null}
              </div>
            </CardBody>
          </Card>

          <Card data-testid="org-telegram">
            <CardTitle info={t('telegramLink.orgHint')}>{t('telegramLink.title')}</CardTitle>
            <CardBody>
              <div className="org-form__stack">
                <p className="org-note org-note--inline">{t('telegramLink.orgNote')}</p>
                {(
                  [
                    ['enabled', 'telegramLink.orgEnabled'],
                    ['ask', 'telegramLink.orgAsk'],
                    ['files', 'telegramLink.orgFiles'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="org-check">
                    <input
                      type="checkbox"
                      checked={profile.telegram?.[key] !== false}
                      disabled={key !== 'enabled' && profile.telegram?.enabled === false}
                      onChange={(event) =>
                        update({
                          telegram: { enabled: true, ask: true, files: true, ...profile.telegram, [key]: event.target.checked },
                        })
                      }
                      data-testid={`org-telegram-${key}`}
                    />
                    <span>{t(label)}</span>
                  </label>
                ))}
              </div>
            </CardBody>
          </Card>

          <GoogleOrganizationCard />

          <Card>
            <CardTitle info={t('organization.signatoriesHint')}>{t('organization.section.signatories')}</CardTitle>
            <CardBody>
              <ul className="org-signatories">
                {profile.signatories.map((signatory, index) => (
                  <li key={index} className="org-signatories__row">
                    <Input
                      id={`org-signatory-name-${index}`}
                      label={t('organization.signatoryName')}
                      value={signatory.fullName}
                      maxLength={120}
                      onChange={(event) =>
                        update({
                          signatories: profile.signatories.map((s, i) =>
                            i === index ? { ...s, fullName: event.target.value } : s,
                          ),
                        })
                      }
                    />
                    <Input
                      id={`org-signatory-title-${index}`}
                      label={t('organization.signatoryTitle')}
                      value={signatory.title}
                      maxLength={120}
                      onChange={(event) =>
                        update({
                          signatories: profile.signatories.map((s, i) =>
                            i === index ? { ...s, title: event.target.value } : s,
                          ),
                        })
                      }
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="org-signatories__remove"
                      onClick={() => update({ signatories: profile.signatories.filter((_, i) => i !== index) })}
                    >
                      {t('organization.removeSignatory')}
                    </Button>
                  </li>
                ))}
              </ul>
              {profile.signatories.length < MAX_SIGNATORIES ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => update({ signatories: [...profile.signatories, { fullName: '', title: '' }] })}
                >
                  {t('organization.addSignatory')}
                </Button>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardTitle info={t('organization.bankHint')}>{t('organization.section.bank')}</CardTitle>
            <CardBody>
              <div className="org-form__grid">
                <Input
                  id="org-bank-name"
                  label={t('organization.bankName')}
                  value={profile.bankDetails.bankName}
                  maxLength={100}
                  onChange={(event) => update({ bankDetails: { ...profile.bankDetails, bankName: event.target.value } })}
                />
                <Input
                  id="org-bank-account"
                  label={t('organization.accountNumber')}
                  value={profile.bankDetails.accountNumber}
                  maxLength={40}
                  inputMode="numeric"
                  autoComplete="off"
                  onChange={(event) =>
                    update({ bankDetails: { ...profile.bankDetails, accountNumber: event.target.value } })
                  }
                />
                <Input
                  id="org-bank-swift"
                  label={t('organization.swift')}
                  value={profile.bankDetails.swift}
                  maxLength={20}
                  autoComplete="off"
                  onChange={(event) => update({ bankDetails: { ...profile.bankDetails, swift: event.target.value } })}
                />
              </div>
            </CardBody>
          </Card>
        </fieldset>

        {editable ? (
          <div className="org-form__footer">
            <Button type="submit" variant="primary" loading={saveProfile.isPending} disabled={!dirty || !profile.name.trim()}>
              {exists ? t('organization.save') : t('organization.create')}
            </Button>
          </div>
        ) : null}
      </form>

      <LogoCard
        logoMediaId={organization.data?.logoMediaId ?? null}
        exists={exists}
        editable={editable}
      />

      {exists ? <MembersCard role={organization.data?.role} /> : null}

    </div>
  )
}

function LogoCard({ logoMediaId, exists, editable }: { logoMediaId: string | null; exists: boolean; editable: boolean }) {
  const { t } = useI18n()
  const toast = useToast()
  const setLogo = useSetOrganizationLogo()
  const { urls, failed } = useMediaUrls({ logo: logoMediaId })

  const save = async (mediaId: string | null): Promise<void> => {
    try {
      await setLogo.mutateAsync(mediaId)
      toast.push(t(mediaId ? 'organization.logoSaved' : 'organization.logoRemoved'), { variant: 'success' })
    } catch {
      toast.push(t('common.error'), { variant: 'error' })
    }
  }

  return (
    <Card className="org-logo">
      <CardTitle info={t('organization.logoHint')}>{t('organization.section.logo')}</CardTitle>
      <CardBody>
        {!exists ? (
          <p className="org-form__hint">{t('organization.logoNeedsOrganization')}</p>
        ) : (
          <>
            <ImagePicker
              kind="logo"
              imageUrl={urls.logo}
              failed={failed.includes('logo')}
              alt={t('organization.logoAlt')}
              uploadLabel={t('organization.logoUpload')}
              replaceLabel={t('organization.logoReplace')}
              removeLabel={t('organization.logoRemove')}
              emptyLabel={t('organization.logoEmpty')}
              disabled={!editable || setLogo.isPending}
              onUploaded={(record) => save(record.id)}
              onRemove={editable ? () => void save(null) : undefined}
              testId="org-logo"
            />
          </>
        )}
      </CardBody>
    </Card>
  )
}

function MembersCard({ role }: { role?: OrganizationRole }) {
  const { t } = useI18n()
  const toast = useToast()
  const { user } = useSession()
  const members = useOrganizationMembers()
  const action = useOrganizationMemberAction()
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState<'member' | 'admin'>('member')

  const canManage = role === 'owner' || role === 'admin'
  const invitations = useOrganizationInvitations(canManage && !isFixtureDataSource())
  const formatDate = useFormatDate()
  const roleLabel = (r: OrganizationRole) => t(`organization.role.${r}`)

  const run = async (input: Parameters<typeof action.mutateAsync>[0], success: string) => {
    try {
      await action.mutateAsync(input)
      toast.push(success, { variant: 'success' })
      return true
    } catch (error) {
      const key =
        error instanceof ApiError
          ? error.status === 429 && input.kind === 'add'
            ? 'organization.inviteLimit'
            : error.status === 404 && input.kind === 'revoke'
              ? 'organization.invitationGone'
              : error.status === 409
              ? input.kind === 'add'
                ? 'organization.memberExists'
                : 'organization.lastOwner'
              : error.status === 403
                ? 'organization.notAllowed'
                : 'common.error'
          : 'common.error'
      toast.push(t(key), { variant: 'error' })
      return false
    }
  }

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()
    if (!email.trim()) return
    if (await run({ kind: 'add', email: email.trim(), role: newRole }, t('organization.memberAdded'))) setEmail('')
  }

  return (
    <Card className="org-members">
      <CardTitle info={t('organization.membersHint')}>{t('organization.section.members')}</CardTitle>
      <CardBody>
        {members.isPending ? (
          <LoadingState label={t('common.loading')} />
        ) : members.isError ? (
          <PanelError onRetry={() => void members.refetch()} />
        ) : members.data === null ? (
          <p className="org-form__hint">{t('organization.membersDemo')}</p>
        ) : (
          <>
            <ul className="org-members__list" data-testid="org-members">
              {members.data.map((member: OrganizationMember) => {
                const isSelf = member.email.toLowerCase() === user?.email?.toLowerCase()
                const canRemove =
                  isSelf || role === 'owner' || (role === 'admin' && member.role === 'member')
                return (
                  <li key={member.userId} className="org-members__row">
                    <div className="org-members__who">
                      <span className="org-members__name">
                        {member.name}
                        {isSelf ? <span className="org-members__you"> ({t('organization.you')})</span> : null}
                      </span>
                      <span className="org-members__email">{member.email}</span>
                    </div>
                    {role === 'owner' ? (
                      <Select
                        id={`member-role-${member.userId}`}
                        aria-label={t('organization.memberRole')}
                        value={member.role}
                        onChange={(event) =>
                          void run(
                            { kind: 'role', userId: member.userId, role: event.target.value as OrganizationRole },
                            t('organization.memberUpdated'),
                          )
                        }
                        options={(['owner', 'admin', 'member'] as const).map((r) => ({ value: r, label: roleLabel(r) }))}
                      />
                    ) : (
                      <Badge>{roleLabel(member.role)}</Badge>
                    )}
                    {canRemove ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          void run(
                            { kind: 'remove', userId: member.userId },
                            isSelf ? t('organization.left') : t('organization.memberRemoved'),
                          )
                        }
                      >
                        {isSelf ? t('organization.leave') : t('organization.removeMember')}
                      </Button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
            {canManage && invitations.data && invitations.data.length > 0 ? (
              <section className="org-invites" aria-labelledby="org-invites-title">
                <h3 id="org-invites-title" className="org-invites__title">
                  {t('organization.pendingTitle')}
                </h3>
                <ul className="org-members__list" data-testid="org-invitations">
                  {invitations.data.map((invitation: OrganizationInvitation) => (
                    <li key={invitation.id} className="org-members__row">
                      <div className="org-members__who">
                        <span className="org-members__name org-members__email-name">{invitation.email}</span>
                        <span className="org-members__email">
                          {t('organization.invitedUntil', { date: formatDate(new Date(invitation.expiresAt)) })}
                        </span>
                      </div>
                      <Badge>{roleLabel(invitation.role)}</Badge>
                      {role === 'owner' || invitation.role === 'member' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t('organization.revokeInvitationFor', { email: invitation.email })}
                          onClick={() =>
                            void run({ kind: 'revoke', invitationId: invitation.id }, t('organization.invitationRevoked'))
                          }
                        >
                          {t('organization.revokeInvitation')}
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {canManage ? (
              <form className="org-members__add" onSubmit={(event) => void handleAdd(event)}>
                <Input
                  id="org-member-email"
                  type="email"
                  label={t('organization.memberEmail')}
                  hint={t('organization.memberEmailHint')}
                  hintMode="focus"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="off"
                  inputMode="email"
                />
                {role === 'owner' ? (
                  <Select
                    id="org-member-role"
                    label={t('organization.memberRole')}
                    value={newRole}
                    onChange={(event) => setNewRole(event.target.value as 'member' | 'admin')}
                    options={[
                      { value: 'member', label: roleLabel('member') },
                      { value: 'admin', label: roleLabel('admin') },
                    ]}
                  />
                ) : null}
                <Button type="submit" variant="secondary" loading={action.isPending} disabled={!email.trim()}>
                  {t('organization.addMember')}
                </Button>
              </form>
            ) : null}
          </>
        )}
      </CardBody>
    </Card>
  )
}

/**
 * Invitations to the signed-in person's own address. Nobody is put in an
 * organization without saying yes here.
 */
function InvitationsForYou({ hasOrganization, onJoined }: { hasOrganization: boolean; onJoined: () => void }) {
  const { t } = useI18n()
  const toast = useToast()
  const mine = useMyInvitations(!isFixtureDataSource())
  const answer = useAnswerInvitation()
  const [busy, setBusy] = useState<string | null>(null)

  if (!mine.data) return null
  if (!mine.data.emailVerified) {
    // Only worth saying to someone who may be waiting to join one.
    return hasOrganization ? null : (
      <p className="org-note" data-testid="org-verify-for-invites">
        {t('organization.verifyForInvites')}
      </p>
    )
  }
  if (mine.data.invitations.length === 0) return null

  const respond = async (invitation: MyInvitation, choice: 'accept' | 'decline') => {
    setBusy(invitation.id)
    try {
      await answer.mutateAsync({ id: invitation.id, answer: choice })
      if (choice === 'accept') {
        onJoined()
        toast.push(t('organization.joined', { organization: invitation.organization.name }), { variant: 'success' })
      } else {
        toast.push(t('organization.declined'), { variant: 'success' })
      }
    } catch (error) {
      toast.push(t(error instanceof ApiError && error.status === 404 ? 'organization.invitationGone' : 'common.error'), {
        variant: 'error',
      })
      void mine.refetch()
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="org-invited" data-testid="org-invited">
      <CardTitle>{t('organization.invitesTitle')}</CardTitle>
      <CardBody>
        <ul className="org-members__list">
          {mine.data.invitations.map((invitation) => {
            const params = {
              name: invitation.invitedByName ?? '',
              organization: invitation.organization.name,
              role: t(`organization.role.${invitation.role}`),
            }
            return (
              <li key={invitation.id} className="org-members__row">
                <p className="org-invited__text">
                  {t(invitation.invitedByName ? 'organization.invitedYou' : 'organization.invitedYouAnon', params)}
                </p>
                <div className="org-invited__actions">
                  <Button
                    size="sm"
                    loading={busy === invitation.id && answer.variables?.answer === 'accept'}
                    disabled={busy !== null}
                    onClick={() => void respond(invitation, 'accept')}
                  >
                    {t('organization.acceptInvite')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === invitation.id && answer.variables?.answer === 'decline'}
                    disabled={busy !== null}
                    onClick={() => void respond(invitation, 'decline')}
                  >
                    {t('organization.declineInvite')}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </CardBody>
    </Card>
  )
}
