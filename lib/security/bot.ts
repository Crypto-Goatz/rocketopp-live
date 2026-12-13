import { NextResponse } from 'next/server'
import { checkBotId } from 'botid/server'

/**
 * BotID gate for POST routes a person triggers from a page on this site.
 * The path MUST also be listed in instrumentation-client.ts, or real browsers
 * will not carry the BotID headers and will be refused here.
 * Returns the 403 to send, or null when the caller is a browser.
 */
export async function rejectBots(): Promise<NextResponse | null> {
  let isBot = false
  try {
    isBot = (await checkBotId()).isBot
  } catch (e) {
    // Same stance as /api/auth/register: an outage in the bot service must not
    // take every form down. Logged so it is visible.
    console.error('[botid] checkBotId failed:', e instanceof Error ? e.message : e)
  }
  if (isBot) return NextResponse.json({ error: 'request_blocked' }, { status: 403 })
  return null
}
