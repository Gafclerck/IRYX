import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApi'

function relativeLuminance(rgbString: string): number {
  const match = rgbString.match(/\d+/g)
  if (!match || match.length < 3) return 0
  const [r, g, b] = match.slice(0, 3).map((v) => {
    const s = Number(v) / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
}

function contrastRatio(fgRgb: string, bgRgb: string): number {
  const l1 = relativeLuminance(fgRgb)
  const l2 = relativeLuminance(bgRgb)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

test.describe('Scénarios d’erreur, accessibilité clavier & audit WCAG 2.1 AA / daltonisme', () => {
  test('gère le renouvellement silencieux 401 -> refresh -> rejeu sans déconnexion', async ({
    page,
  }) => {
    await installMockApi(page, { role: 'analyst', failRefreshOnce: true })

    await page.goto('/login')
    await page.getByLabel('Email').fill('analyst@iryx.local')
    await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
    await page.getByRole('button', { name: 'Se connecter' }).click()

    await expect(page).toHaveURL(/\/cases$/)
    await page.getByTestId('open-case-case-001').click()
    await expect(page).toHaveURL(/\/cases\/case-001$/)
    await expect(page.getByTestId('sidebar-case-title')).toBeVisible()
  })

  test('bloque un dossier en 403 avec ForbiddenState sans fuite de données', async ({ page }) => {
    await installMockApi(page, { role: 'analyst', forbiddenCaseId: 'case-forbidden' })

    await page.goto('/login')
    await page.getByLabel('Email').fill('analyst@iryx.local')
    await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page).toHaveURL(/\/cases$/)

    await page.goto('/cases/case-forbidden')
    await expect(page.getByTestId('case-forbidden-state')).toBeVisible()
  })

  test('refuse un exécutable dangereux côté client sur /evidence sans appel réseau', async ({
    page,
  }) => {
    await installMockApi(page, { role: 'analyst' })
    let uploadRequests = 0
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/evidences')) uploadRequests += 1
    })

    await page.goto('/login')
    await page.getByLabel('Email').fill('analyst@iryx.local')
    await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page).toHaveURL(/\/cases$/)

    await page.getByTestId('open-case-case-001').click()
    await page.getByTestId('sidebar-step-2').click()
    await expect(page.getByTestId('evidence-dropzone')).toBeVisible()

    const fileInput = page.getByTestId('evidence-file-input')
    await fileInput.setInputFiles({
      name: 'payload.exe',
      mimeType: 'application/x-msdownload',
      buffer: Buffer.from('MZ'),
    })

    await expect(page.getByTestId('evidence-rejected-banner')).toBeVisible()
    expect(uploadRequests).toBe(0)
  })

  test('gère la coupure réseau DP-05 sur la console Run et propose Réessayer la connexion', async ({
    page,
  }) => {
    await page.clock.install()
    await installMockApi(page, { role: 'analyst', networkCutoffTimeline: true })

    await page.goto('/login')
    await page.getByLabel('Email').fill('analyst@iryx.local')
    await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page).toHaveURL(/\/cases$/)

    await page.getByTestId('open-case-case-001').click()
    const cutoffState = page.getByTestId('run-network-cutoff-state')
    const waitFailedRun = () =>
      page.waitForEvent('requestfailed', (req) =>
        /\/investigations\/[^/]+$/.test(new URL(req.url()).pathname),
      )

    const firstFailure = waitFailedRun()
    await page.getByTestId('sidebar-step-4').click()
    await expect(page).toHaveURL(/\/cases\/case-001\/run$/)
    await firstFailure
    await page.clock.runFor(50)

    for (const backoffMs of [6_500, 6_500, 12_500]) {
      if (await cutoffState.isVisible()) break
      const nextFailure = waitFailedRun()
      await page.clock.fastForward(backoffMs)
      await nextFailure
      await page.clock.runFor(50)
    }

    await expect(cutoffState).toBeVisible()
    await expect(page.getByTestId('run-retry-connection-button')).toBeVisible()
  })

  test('vérifie les ratios de contraste WCAG 2.1 AA des tokens V1 et le double codage daltonisme', async ({
    page,
  }) => {
    await installMockApi(page, { role: 'investigator' })
    await page.goto('/login')

    const colors = await page.evaluate(() => {
      const probe = document.createElement('div')
      document.body.appendChild(probe)
      const resolve = (cssVar: string) => {
        probe.style.color = `var(${cssVar})`
        return getComputedStyle(probe).color
      }
      const result = {
        canvas: resolve('--irix-color-bg-canvas'),
        surface: resolve('--irix-color-bg-surface'),
        raised: resolve('--irix-color-bg-raised'),
        textPrimary: resolve('--irix-color-text-primary'),
        textSecondary: resolve('--irix-color-text-secondary'),
        primaryFill: resolve('--irix-color-primary-fill'),
        onPrimary: resolve('--irix-color-on-primary'),
        primaryText: resolve('--irix-color-primary-text'),
        agent: resolve('--irix-color-agent'),
        warning: resolve('--irix-color-warning'),
        critical: resolve('--irix-color-critical'),
        success: resolve('--irix-color-success'),
      }
      probe.remove()
      return result
    })

    expect(contrastRatio(colors.textPrimary, colors.canvas)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.textPrimary, colors.surface)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.textPrimary, colors.raised)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.textSecondary, colors.surface)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.onPrimary, colors.primaryFill)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.primaryText, colors.surface)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.agent, colors.canvas)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.warning, colors.surface)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.critical, colors.canvas)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.success, colors.surface)).toBeGreaterThanOrEqual(4.5)

    // Vérification du double codage (icône + libellé) sur Revue H2/H3
    await page.getByLabel('Email').fill('investigator@iryx.local')
    await page.getByLabel('Mot de passe').fill('MotDePasseRobuste123!')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page).toHaveURL(/\/cases$/)

    await page.getByTestId('open-case-case-001').click()
    await page.getByTestId('sidebar-step-6').click()
    await expect(page.getByTestId('review-findings-list')).toBeVisible()
    await expect(page.getByTestId('finding-severity-finding-001')).toContainText('ÉLEVÉE')
    await expect(page.getByTestId('review-h2-banner')).toContainText('Porte H2')
    await expect(page.getByTestId('human-gate-banner-h3')).toContainText('Porte H3')
  })
})
