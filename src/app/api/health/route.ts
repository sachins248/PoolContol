// Simple "is the server up?" endpoint for uptime/monitoring checks.
import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() })
}
