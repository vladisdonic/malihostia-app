// Compares extraction models on real hotel websites (same crawled pages for
// every model). Run: npx tsx --conditions=react-server scripts/eval/extraction-bakeoff.ts <url>...
// Needs OPENAI_API_KEY / ANTHROPIC_API_KEY; the attribute catalogue comes from scripts/seed.
// Nothing is written to the database; the report goes to .bakeoff/.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { ATTRIBUTES } from '../seed/attributes'
import { crawlHotel, type CrawlResult } from '@/lib/crawl/crawl-hotel'
import { extractionProvider } from '@/lib/ai/providers'
import { validatePricing, validateSuggestions } from '@/lib/ai/validate-suggestions'

process.loadEnvFile('.env.local')
const OUT = '.bakeoff'
const MODELS = (process.env.BAKEOFF_MODELS ?? 'gpt-6-luna,gpt-6-sol,claude-haiku-4-5,claude-sonnet-5').split(',')

async function main() {
  const urls = process.argv.slice(2)
  if (!urls.length) throw new Error('usage: extraction-bakeoff.ts <hotel url>...')
  mkdirSync(OUT, { recursive: true })
  const attributes = ATTRIBUTES

  const report: Record<string, unknown>[] = []
  for (const url of urls) {
    const cacheFile = `${OUT}/${new URL(url).hostname}.pages.json`
    let crawl: CrawlResult
    if (existsSync(cacheFile)) crawl = JSON.parse(readFileSync(cacheFile, 'utf8')) as CrawlResult
    else {
      crawl = await crawlHotel(url)
      writeFileSync(cacheFile, JSON.stringify(crawl, null, 2))
    }
    const chars = crawl.pages.reduce((n, p) => n + p.text.length, 0)
    console.log(`\n${url}: ${crawl.pages.length} pages, ${chars} chars, skipped ${crawl.skipped.length}`)
    for (const p of crawl.pages) console.log(`   · ${p.url}`)

    for (const model of MODELS) {
      const provider = extractionProvider(model)
      try {
        const res = await provider.extract({ hotelName: crawl.pages[0].title, pages: crawl.pages, attributes })
        const v = validateSuggestions(res.output.attributes, attributes, crawl.pages)
        const pr = validatePricing(res.output.pricing, crawl.pages)
        const reasons = v.dropped.reduce<Record<string, number>>((m, d) => ((m[d.reason] = (m[d.reason] ?? 0) + 1), m), {})
        console.log(
          `   ${model.padEnd(12)} kept ${String(v.kept.length).padStart(3)} / returned ${String(res.output.attributes.length).padStart(3)}  dropped ${JSON.stringify(reasons)}  pricing ${pr.kept.length}/${res.output.pricing.length}  ${res.usage.inputTokens}+${res.usage.outputTokens} tok  $${res.usage.costUsd?.toFixed(4)}  ${(res.durationMs / 1000).toFixed(0)} s`,
        )
        report.push({ url, model, usage: res.usage, durationMs: res.durationMs, kept: v.kept, dropped: v.dropped, pricingKept: pr.kept, pricingDropped: pr.dropped })
      } catch (err) {
        console.log(`   ${model.padEnd(12)} ERROR ${err instanceof Error ? err.message : String(err)}`)
        report.push({ url, model, error: String(err) })
      }
    }
  }
  writeFileSync(process.env.BAKEOFF_REPORT ?? `${OUT}/report.json`, JSON.stringify(report, null, 2))
  console.log(`\nreport: ${OUT}/report.json`)
}

void main()
