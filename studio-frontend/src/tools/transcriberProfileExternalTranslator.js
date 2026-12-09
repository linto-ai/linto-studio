export function withExternalTranslator(config) {
  const value = config.externalTranslator
  const pin = typeof value === "string" ? value.trim() : value
  return { ...config, externalTranslator: pin || null }
}
