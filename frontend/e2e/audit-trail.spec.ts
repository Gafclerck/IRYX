import { expect, test, type Page } from '@playwright/test'
import { installMockApi } from './fixtures/mockApi'

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth
  })
  expect(overflow).toBe(false)
}

async function loginAs(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Adresse électronique').fill(email)
  await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/cases$/)
}

test.describe("Story 15.1 — Piste d'audit immuable RBAC (Playwright E2E)", () => {
  test("autorise investigator à consulter le Journal d'audit, inspecter le JSON Sheet et fermer avec Escape sans débordement", async ({
    page,
  }) => {
    await installMockApi(page, { role: 'investigator' })
    await loginAs(page, 'investigator@iryx.local')

    await page.getByTestId('open-case-case-001').click()
    await expect(page).toHaveURL(/\/cases\/case-001$/)

    const auditNav = page.getByTestId('sidebar-step-8')
    await expect(auditNav).toBeVisible()
    await expect(auditNav).toContainText("Journal d'audit")
    await auditNav.click()

    await expect(page).toHaveURL(/\/cases\/case-001\/audit$/)
    await expect(page.getByTestId('audit-table')).toBeVisible()
    await expect(page.getByTestId('audit-row-audit-001')).toBeVisible()
    await expect(page.getByTestId('audit-row-audit-002')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    await page.getByTestId('audit-inspect-audit-002').click()
    await expect(page.getByTestId('audit-detail-drawer')).toBeVisible()
    const detailsPre = page.getByTestId('audit-drawer-details-json')
    await expect(detailsPre).toContainText('"decision": "reject"')
    await expect(detailsPre).toContainText('"mode": "local_template"')
    await expect(detailsPre).toHaveClass(/font-mono/)

    await page.keyboard.press('Escape')
    await expect(page.getByTestId('audit-detail-drawer')).toBeHidden()
    await assertNoHorizontalOverflow(page)
  })

  test("masque le Journal d'audit pour analyst et bloque l'accès direct /audit avec ForbiddenState (403)", async ({
    page,
  }) => {
    await installMockApi(page, { role: 'analyst' })
    await loginAs(page, 'analyste@iryx.local')

    await page.getByTestId('open-case-case-001').click()
    await expect(page).toHaveURL(/\/cases\/case-001$/)

    await expect(page.getByTestId('sidebar-step-8')).toBeHidden()

    await page.goto('/cases/case-001/audit')
    await expect(page.getByTestId('audit-forbidden-state')).toBeVisible()
    await expect(page.getByTestId('audit-table')).toHaveCount(0)
    await assertNoHorizontalOverflow(page)
  })
})
