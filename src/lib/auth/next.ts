/** Where to go after signing in: a template in the app (/templates/…), else the workspace home. Nothing else is followed. */
export function safeNext(value: string | null): string {
  return value && /^\/templates\/[A-Za-z0-9-]+(?:\/create)?$/.test(value) ? value : '/'
}
