import { expect, test, type Page } from '@playwright/test'
import { installMockApi } from './fixtures/mockApi'

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth
  })
  expect(overflow).toBe(false)
}

async function assertZeroStorage(page: Page) {
  const counts = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }))
  expect(counts.local).toBe(0)
  expect(counts.session).toBe(0)
}

test.describe("Parcours E2E complet d'investigation (10 étapes) à 1280x720", () => {
  test('parcourt Connexion → Enquêtes → Contexte → Preuves → Plan H1 → Agents → Résultats → Revue H2/H3 → Rapport', async ({
    page,
  }) => {
    await installMockApi(page, { role: 'investigator' })

    // 1. Connexion
    await page.goto('/login')
    await expect(page.locator('#login-email')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.getByLabel('Adresse électronique').fill('investigator@iryx.local')
    await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
    await page.getByRole('button', { name: 'Se connecter' }).click()

    // 2. Tableau de bord des enquêtes (/cases)
    await expect(page).toHaveURL(/\/cases$/)
    await expect(page.getByText('Incident Ransomware LockBit v3')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.getByTestId('open-case-case-001').click()

    // 3. Contexte du dossier (/cases/case-001)
    await expect(page).toHaveURL(/\/cases\/case-001$/)
    await expect(page.getByTestId('sidebar-case-title')).toHaveText(
      'Incident Ransomware LockBit v3',
    )
    await assertNoHorizontalOverflow(page)

    // 4. Preuves XHR + Tiroir Sheet + Lancement analyse
    await page.getByTestId('sidebar-step-2').click()
    await expect(page).toHaveURL(/\/cases\/case-001\/evidence$/)
    await expect(page.getByTestId('evidence-inventory-table')).toBeVisible()
    await page.getByTestId('evidence-row-evi-001').click()
    await expect(page.getByTestId('evidence-detail-drawer')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('evidence-detail-drawer')).toBeHidden()
    await assertNoHorizontalOverflow(page)

    await page.getByTestId('launch-analysis-btn').click()

    // 5. Planification & Porte H1
    await expect(page).toHaveURL(/\/cases\/case-001\/plan$/)
    await expect(page.getByTestId('plan-step-list')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.getByTestId('plan-validate-button').click()
    await expect(page.getByTestId('plan-decision-dialog')).toBeVisible()
    await page.getByTestId('plan-decision-confirm').click()

    // 6. Console des Agents
    await page.getByTestId('sidebar-step-4').click()
    await expect(page).toHaveURL(/\/cases\/case-001\/run$/)
    await expect(page.getByTestId('run-agent-card-planner')).toBeVisible()
    await expect(page.getByTestId('run-activity-log')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    // 7. Résultats (3 onglets + Source Sheet)
    await page.getByTestId('sidebar-step-5').click()
    await expect(page).toHaveURL(/\/cases\/case-001\/results$/)
    await expect(page.getByTestId('timeline-list')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    // Ouverture du tiroir Source puis fermeture Escape
    await page.getByTestId('timeline-source-chip').first().click()
    await expect(page.getByTestId('source-detail-drawer')).toBeVisible()
    await expect(page.getByTestId('source-raw-excerpt')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('source-detail-drawer')).toBeHidden()

    // Bascule Corrélations & Artefacts puis Hypothèses
    await page.getByTestId('results-tab-correlations').click()
    await expect(page.getByTestId('correlations-groups-list')).toBeVisible()
    await expect(page.getByTestId('tool-executions-table')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    await page.getByTestId('results-tab-hypotheses').click()
    await expect(page.getByTestId('hypotheses-list')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    // 8. Revue H2 & Porte H3 Presidio
    await page.getByTestId('hypotheses-go-review-link').click()
    await expect(page).toHaveURL(/\/cases\/case-001\/review$/)
    await expect(page.getByTestId('review-findings-list')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    await page.getByTestId('finding-validate-finding-001').click()
    await expect(page.getByTestId('review-count-validated')).toHaveText('1')

    await page.getByTestId('finding-reject-finding-002').click()
    await page
      .getByTestId('finding-reject-reason-finding-002')
      .fill('Comportement légitime confirmé.')
    await page.getByTestId('finding-reject-confirm-finding-002').click()
    await expect(page.getByTestId('review-count-rejected')).toHaveText('1')

    await page.getByTestId('h2-proceed-btn').click()
    await expect(page.getByTestId('h2-decision-feedback')).toBeVisible()

    // Porte H3 : aperçu Presidio, case de consentement requise, puis décision locale
    await expect(page.getByTestId('h3-anonymized-text')).toContainText('<HOSTNAME_1>')
    await expect(page.getByTestId('h3-approve-btn')).toBeDisabled()
    await page.getByTestId('h3-consent-checkbox').check()
    await expect(page.getByTestId('h3-approve-btn')).toBeEnabled()
    await page.getByTestId('h3-reject-local-btn').click()
    await expect(page.getByTestId('h3-decision-feedback')).toBeVisible()

    // 9. Rapports scellés & Téléchargement SHA-256
    await page.getByTestId('review-generate-report-link').click()
    await expect(page).toHaveURL(/\/cases\/case-001\/report$/)
    await expect(page.getByTestId('report-history-table')).toBeVisible()
    await expect(page.getByTestId('report-preview')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('report-download-button').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('rapport-case-001-v2.md')
    await expect(page.getByTestId('report-verified-header-sha256')).toBeVisible()

    // 10. Aucun stockage persistant navigateur
    await assertZeroStorage(page)
  })
})
