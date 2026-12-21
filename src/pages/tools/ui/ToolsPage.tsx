import type { ReactNode } from 'react'

import { Tabs } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { ScreenHeader } from '~/shared/ui/screen-header'

import type { Calculator } from '../model/defaults'
import { useCalculatorStore } from '../model/store'
import { CompoundCalculator } from './CompoundCalculator'
import { InflationCalculator } from './InflationCalculator'
import { InstallmentCalculator } from './InstallmentCalculator'
import { LoanCalculator } from './LoanCalculator'

export function ToolsPage() {
  const { t } = useTranslation()
  // Рассрочка рядом с кредитом: её ставку сравнивают со ставкой кредита.
  const tabs = [
    { id: 'compound', label: t('tools.compound'), panel: <CompoundCalculator /> },
    { id: 'loan', label: t('tools.loan'), panel: <LoanCalculator /> },
    { id: 'installment', label: t('tools.installment'), panel: <InstallmentCalculator /> },
    { id: 'inflation', label: t('tools.inflation'), panel: <InflationCalculator /> },
  ] as const satisfies readonly { id: Calculator; label: string; panel: ReactNode }[]
  // Открытый калькулятор хранит стор: после перехода на другую вкладку экран открывается на нём же.
  const calculator = useCalculatorStore((s) => s.calculator)
  const open = useCalculatorStore((s) => s.open)

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader hasBack={false} title={t('tools.title')} />
      <Tabs
        onSelectionChange={(key) => {
          const next = tabs.find((tab) => tab.id === key)

          if (next) {
            open(next.id)
          }
        }}
        selectedKey={calculator}
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label={t('tools.label')}>
            {tabs.map((tab) => (
              <Tabs.Tab id={tab.id} key={tab.id}>
                {tab.label}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
        {tabs.map((tab) => (
          <Tabs.Panel className="flex flex-col gap-3 px-0 pt-3" id={tab.id} key={tab.id}>
            {tab.panel}
          </Tabs.Panel>
        ))}
      </Tabs>
    </div>
  )
}
