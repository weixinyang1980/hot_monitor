import { afterEach, expect, it, vi } from 'vitest'
import { collectStories } from '../src/sources.js'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('stops only the discontinued X search batch and keeps earlier stories and RSS', async () => {
  vi.stubEnv('TWITTERAPI_API_KEY', 'offline')
  vi.stubEnv('TWITTERAPI_SEARCH_URL', 'https://search.invalid/x')
  vi.stubEnv('FIRECRAWL_API_KEY', '')
  const queries: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.startsWith('https://search.invalid/')) {
      return new Response('<item><title>News</title></item>')
    }
    const phrase = new URL(url).searchParams.get('query')!
    queries.push(phrase)
    if (phrase === 'gone') return Response.json({ code: 'service_discontinued' }, { status: 410 })
    if (phrase === 'missing') return Response.json({ code: 'missing' }, { status: 410 })
    return Response.json({ tweets: [{ id: '1', text: phrase, author: { userName: 'openai' } }] })
  })

  const stories = await collectStories(['first', 'gone', 'skip'])
  expect(queries).toEqual(['first', 'gone'])
  expect(stories.some(story => story.sourceType === 'rss')).toBe(true)
  expect(stories.filter(story => story.sourceType === 'twitter').map(story => story.title)).toEqual(['first'])

  await collectStories(['missing', 'last'])
  expect(queries).toEqual(['first', 'gone', 'missing', 'last'])
})
