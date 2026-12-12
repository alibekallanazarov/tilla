import { Card } from '@heroui/react'
import { useNavigate } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'

import { isTelegramEnv } from '~/shared/lib/telegram'
import { CardHeading } from '~/shared/ui/card-heading'
import { ScreenHeader } from '~/shared/ui/screen-header'

import { LanguageSwitcher } from './LanguageSwitcher'
import { ResetDataButton } from './ResetDataButton'
import { SourceLink } from './SourceLink'
import { ThemeSwitcher } from './ThemeSwitcher'

// Открывается из нативного пункта меню «Настройки» в Telegram или кнопкой с шестерёнкой в браузере.
export function SettingsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('settings.title')} />
      <Card>
        <Card.Header>
          <CardHeading>{t('settings.language')}</CardHeading>
        </Card.Header>
        <LanguageSwitcher />
      </Card>
      {/* Вне Telegram выбирать не из чего: там всегда палитра приложения. */}
      {isTelegramEnv() && (
        <Card>
          <Card.Header>
            <CardHeading>{t('settings.theme')}</CardHeading>
          </Card.Header>
          <ThemeSwitcher />
        </Card>
      )}
      <Card>
        <Card.Header>
          <CardHeading>{t('settings.privacyTitle')}</CardHeading>
          <Card.Description>{t('settings.privacyText')}</Card.Description>
        </Card.Header>
      </Card>
      <Card>
        <Card.Header>
          <CardHeading>{t('settings.sourcesTitle')}</CardHeading>
          <Card.Description>
            <Trans
              components={{
                cbu: <SourceLink href="https://cbu.uz" />,
                lex: <SourceLink href="https://lex.uz" />,
                stat: <SourceLink href="https://stat.uz" />,
              }}
              i18nKey="settings.sourcesText"
            />
          </Card.Description>
        </Card.Header>
      </Card>
      <ResetDataButton onReset={() => void navigate({ replace: true, to: '/' })} />
    </div>
  )
}
