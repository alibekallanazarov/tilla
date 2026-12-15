import { useId, useState } from 'react'

import { AlertDialog, Button } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { confirmAction, haptic, isConfirmPopupAvailable } from '~/shared/lib/telegram'

import { resetUserData } from '../model/reset'

interface ResetDataButtonProps {
  onReset: () => void
}

// Удаление всех данных отменить нельзя, поэтому оно требует подтверждения: в Telegram — нативный попап,
// вне Telegram — AlertDialog из HeroUI с кнопкой, названной по действию.
export function ResetDataButton({ onReset }: Readonly<ResetDataButtonProps>) {
  const { t } = useTranslation()
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const reset = (): void => {
    resetUserData()
    haptic.notify('warning')
    onReset()
  }

  const handlePress = async (): Promise<void> => {
    if (!isConfirmPopupAvailable()) {
      setIsDialogOpen(true)

      return
    }

    const isConfirmed = await confirmAction({
      actionText: t('settings.reset'),
      cancelText: t('common.cancel'),
      message: t('settings.resetText'),
      title: t('settings.resetTitle'),
    })

    if (isConfirmed) {
      reset()
    }
  }

  const textId = useId()

  return (
    <>
      <Button fullWidth onPress={() => void handlePress()} size="lg" variant="danger-soft">
        {t('settings.reset')}
      </Button>
      {/* Esc закрывает диалог, как требует шаблон WAI-ARIA APG (Alert Dialog): это безопасная отмена.
          В HeroUI закрытие по Esc по умолчанию выключено (isKeyboardDismissDisabled). */}
      <AlertDialog.Backdrop isKeyboardDismissDisabled={false} isOpen={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <AlertDialog.Container>
          {/* aria-describedby: скринридер читает вместе с вопросом, что удалится (APG, Alert Dialog). */}
          <AlertDialog.Dialog aria-describedby={textId}>
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>{t('settings.resetTitle')}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p id={textId}>{t('settings.resetText')}</p>
            </AlertDialog.Body>
            {/* Кнопки во всю ширину, одна под другой: на узком экране длинные подписи переносились неровно. */}
            <AlertDialog.Footer>
              {/* Фокус при открытии — на безопасном действии (APG, Alert Dialog). */}
              {/* eslint-disable-next-line jsx-a11y/no-autofocus -- причина в комментарии выше */}
              <Button autoFocus fullWidth size="lg" slot="close" variant="tertiary">
                {t('common.cancel')}
              </Button>
              <Button fullWidth onPress={reset} size="lg" slot="close" variant="danger">
                {t('settings.reset')}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </>
  )
}
