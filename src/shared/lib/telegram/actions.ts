import { hapticFeedback, openLink, popup } from '@tma.js/sdk-react'

import { isTelegramEnv } from './environment'

type ImpactStyle = 'heavy' | 'light' | 'medium' | 'rigid' | 'soft'
type NotificationType = 'error' | 'success' | 'warning'

// Тактильный отклик; там, где его нет (браузер, старые клиенты), вызов молча пропускается.
export const haptic = {
  impact(style: ImpactStyle = 'light'): void {
    if (isTelegramEnv()) {
      hapticFeedback.impactOccurred.ifAvailable(style)
    }
  },
  notify(type: NotificationType): void {
    if (isTelegramEnv()) {
      hapticFeedback.notificationOccurred.ifAvailable(type)
    }
  },
  // Только для смены выбора, не для его подтверждения (документация Telegram).
  selection(): void {
    if (isTelegramEnv()) {
      hapticFeedback.selectionChanged.ifAvailable()
    }
  },
}

const OK_BUTTON_ID = 'ok'

interface ConfirmOptions {
  actionText: string
  cancelText: string
  message: string
  title: string
}

// Подтверждение необратимого действия: нативный попап Telegram с красной (destructive) кнопкой,
// названной по действию (Bot API PopupButton). Без попапа ничего не подтверждено. Отмена — кнопка
// default со своей подписью, а не type: 'cancel': её текст Telegram берёт из языка клиента,
// и он расходился бы с языком приложения.
export async function confirmAction({ actionText, cancelText, message, title }: ConfirmOptions): Promise<boolean> {
  // Попап уже открыт (второе касание кнопки до его появления): ответ даст первый, а второй вызов SDK
  // отклонил бы ошибкой ConcurrentCallError.
  if (!isConfirmPopupAvailable() || popup.isOpened()) {
    return false
  }

  // Попап не открылся (сбой запроса, текст длиннее лимита Bot API): действие не подтверждено. Вызывающий код
  // не ждёт отказа, и без обработки он стал бы необработанной ошибкой.
  try {
    const buttonId = await popup.show({
      buttons: [
        { id: OK_BUTTON_ID, text: actionText, type: 'destructive' },
        { text: cancelText, type: 'default' },
      ],
      message,
      title,
    })

    return buttonId === OK_BUTTON_ID
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error(error)
    }

    return false
  }
}

// true, если подтверждение может показать нативный попап Telegram; иначе экран показывает свой диалог.
export function isConfirmPopupAvailable(): boolean {
  return isTelegramEnv() && popup.show.isAvailable()
}

// Внешняя ссылка: в Telegram — через openLink, во внешнем браузере, и мини-приложение остаётся открытым
// (документация Telegram Mini Apps); вне Telegram — в новой вкладке.
export function openExternalLink(url: string): void {
  if (isTelegramEnv() && openLink.isAvailable()) {
    openLink(url)

    return
  }

  window.open(url, '_blank', 'noopener,noreferrer')
}
