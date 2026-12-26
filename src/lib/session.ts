export const SESSION_COOKIE_NAME = "kugelblitz_session"
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export interface SessionPayload {
  userId: number
  githubId: number
  githubLogin?: string
  avatarUrl?: string | null
  exp: number
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET must be set (at least 16 characters)")
  }
  return secret
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  )
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: SESSION_MAX_AGE,
    path: "/",
  }
}

export async function signSessionToken(input: {
  userId: number
  githubId: number
  githubLogin?: string
  avatarUrl?: string | null
}): Promise<string> {
  const secret = getSessionSecret()
  const payload: SessionPayload = {
    userId: input.userId,
    githubId: input.githubId,
    githubLogin: input.githubLogin,
    avatarUrl: input.avatarUrl ?? null,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  }
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const key = await importHmacKey(secret)
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(encodedPayload))
  return `${encodedPayload}.${toBase64Url(new Uint8Array(signature))}`
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 16) return null

  const parts = token.split(".")
  if (parts.length !== 2) return null
  const [encodedPayload, encodedSig] = parts
  if (!encodedPayload || !encodedSig) return null

  const sigBytes = fromBase64Url(encodedSig)
  if (!sigBytes) return null

  const key = await importHmacKey(secret)
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes.buffer as ArrayBuffer,
    encoder.encode(encodedPayload),
  )
  if (!valid) return null

  const payloadBytes = fromBase64Url(encodedPayload)
  if (!payloadBytes) return null

  try {
    const parsed = JSON.parse(decoder.decode(payloadBytes)) as Partial<SessionPayload>
    if (
      typeof parsed.userId !== "number" ||
      typeof parsed.githubId !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null
    }
    return {
      userId: parsed.userId,
      githubId: parsed.githubId,
      githubLogin:
        typeof parsed.githubLogin === "string" ? parsed.githubLogin : undefined,
      avatarUrl:
        typeof parsed.avatarUrl === "string" || parsed.avatarUrl === null
          ? parsed.avatarUrl
          : undefined,
      exp: parsed.exp,
    }
  } catch {
    return null
  }
}
